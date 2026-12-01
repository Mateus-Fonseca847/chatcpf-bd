/*
  Envio, edição e exclusão de mensagens.
  Requisitos 1.4, 1.5, 1.8, 1.9 e 1.10.
*/
import { Router } from 'express';
import { pool, emTransacao } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin } from '../sessao.js';
import { limparCpf, textoObrigatorio, idNumerico } from '../validacao.js';

export const rotasMensagens = Router();
rotasMensagens.use(exigirLogin);

const TAMANHO_MAXIMO = 4000;

/*
  Envia uma mensagem para um ou mais destinos de uma vez.
  Corpo: { texto, usuarios: [cpf...], grupos: [id...] }

  O texto é gravado UMA vez em mensagem, e cada destino vira uma linha em entrega (1.9).
  Enviar para o próprio CPF é a mensagem para si mesmo (1.10).
  Tudo acontece dentro de uma transação: se um destino for recusado, nada é gravado.
*/
rotasMensagens.post('/', async (req, res) => {
  const eu = req.usuario.cpf;
  const texto = textoObrigatorio(req.body.texto, 'mensagem', TAMANHO_MAXIMO);
  const usuarios = [...new Set((req.body.usuarios || []).map(limparCpf))];
  const grupos = [...new Set((req.body.grupos || []).map((g) => idNumerico(g, 'Grupo')))];
  if (!usuarios.length && !grupos.length) throw new ErroApp(400, 'Escolha pelo menos um destinatário.');

  // O programa avisa: destinatários precisam existir e estar ativos (1.12).
  if (usuarios.length) {
    const [ativos] = await pool.query(
      `SELECT cpf, nome, situacao FROM usuario WHERE cpf IN (:usuarios)`,
      { usuarios }
    );
    for (const cpf of usuarios) {
      const pessoa = ativos.find((a) => a.cpf === cpf);
      if (!pessoa) throw new ErroApp(404, `O CPF ${cpf} não está cadastrado.`);
      if (pessoa.situacao !== 'ativo') throw new ErroApp(400, `${pessoa.nome} está com a conta desativada.`);
    }
  }

  // O programa avisa: só é possível enviar para grupos ativos dos quais o usuário participa (1.9).
  // Um gatilho no banco (Passo 8) também garante a participação.
  if (grupos.length) {
    const [meus] = await pool.query(
      `SELECT g.id, g.nome, g.situacao,
              EXISTS (SELECT 1 FROM participacao p WHERE p.id_grupo = g.id AND p.cpf_usuario = :eu) AS membro
         FROM grupo g WHERE g.id IN (:grupos)`,
      { grupos, eu }
    );
    for (const id of grupos) {
      const grupo = meus.find((g) => g.id === id);
      if (!grupo) throw new ErroApp(404, 'Grupo não encontrado.');
      if (!grupo.membro) throw new ErroApp(403, `Você não participa do grupo ${grupo.nome}.`);
      if (grupo.situacao !== 'ativo') throw new ErroApp(400, `O grupo ${grupo.nome} está desativado.`);
    }
  }

  const id = await emTransacao(async (conexao) => {
    const [resultado] = await conexao.query(
      `INSERT INTO mensagem (texto, cpf_remetente) VALUES (:texto, :eu)`,
      { texto, eu }
    );
    const idMensagem = resultado.insertId;
    for (const cpf of usuarios) {
      await conexao.query(
        `INSERT INTO entrega (id_mensagem, cpf_destinatario) VALUES (:idMensagem, :cpf)`,
        { idMensagem, cpf }
      );
    }
    for (const idGrupo of grupos) {
      await conexao.query(
        `INSERT INTO entrega (id_mensagem, id_grupo) VALUES (:idMensagem, :idGrupo)`,
        { idMensagem, idGrupo }
      );
    }
    return idMensagem;
  });

  res.status(201).json({ id, destinos: usuarios.length + grupos.length });
});

// Edita o texto de uma mensagem. Só o remetente pode, e a data de edição é registrada (1.8).
rotasMensagens.put('/:id', async (req, res) => {
  const eu = req.usuario.cpf;
  const id = idNumerico(req.params.id, 'Mensagem');
  const texto = textoObrigatorio(req.body.texto, 'mensagem', TAMANHO_MAXIMO);

  // A condição cpf_remetente = :eu garante que ninguém edita mensagem de outra pessoa.
  const [resultado] = await pool.query(
    `UPDATE mensagem SET texto = :texto, data_edicao = NOW()
      WHERE id = :id AND cpf_remetente = :eu`,
    { texto, id, eu }
  );
  if (!resultado.affectedRows) throw new ErroApp(403, 'Só quem enviou pode editar esta mensagem.');
  res.json({ ok: true });
});

/*
  Exclui uma mensagem apenas da caixa de quem pediu (1.8).
  Não apaga a linha de mensagem: registra a exclusão em mensagem_excluida.
  Quando todos os envolvidos excluírem, o evento do banco (Passo 9) apaga a mensagem de vez (2.8).
*/
rotasMensagens.delete('/:id', async (req, res) => {
  const eu = req.usuario.cpf;
  const id = idNumerico(req.params.id, 'Mensagem');

  // Só pode excluir quem enxerga a mensagem: remetente, destinatário ou membro do grupo.
  const [visivel] = await pool.query(
    `SELECT 1
       FROM mensagem m
       JOIN entrega e ON e.id_mensagem = m.id
      WHERE m.id = :id
        AND (
              m.cpf_remetente = :eu
           OR e.cpf_destinatario = :eu
           OR e.id_grupo IN (SELECT id_grupo FROM participacao WHERE cpf_usuario = :eu)
        )
      LIMIT 1`,
    { id, eu }
  );
  if (!visivel.length) throw new ErroApp(404, 'Mensagem não encontrada.');

  // INSERT IGNORE: se a pessoa já tinha excluído, a chave composta repetida é ignorada.
  await pool.query(
    `INSERT IGNORE INTO mensagem_excluida (id_mensagem, cpf_usuario) VALUES (:id, :eu)`,
    { id, eu }
  );
  res.json({ ok: true });
});
