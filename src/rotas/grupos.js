/*
  Grupos de conversa.
  Requisitos 1.2 (criar grupos), 1.3 (incluir usuários), 1.6 (denúncias) e 1.7 (o criador gerencia o grupo).
*/
import { Router } from 'express';
import { pool, emTransacao } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin } from '../sessao.js';
import { limparCpf, textoObrigatorio, idNumerico } from '../validacao.js';

export const rotasGrupos = Router();
rotasGrupos.use(exigirLogin);

// Carrega o grupo e confere a participação de quem pediu.
async function buscarGrupo(id, eu) {
  const [linhas] = await pool.query(
    `SELECT g.id, g.nome, g.situacao, g.data_criacao, g.cpf_criador, u.nome AS nome_criador,
            EXISTS (SELECT 1 FROM participacao p WHERE p.id_grupo = g.id AND p.cpf_usuario = :eu) AS membro
       FROM grupo g
       JOIN usuario u ON u.cpf = g.cpf_criador
      WHERE g.id = :id`,
    { id, eu }
  );
  if (!linhas.length) throw new ErroApp(404, 'Grupo não encontrado.');
  return { ...linhas[0], membro: Boolean(linhas[0].membro) };
}

// Regra do requisito 1.7: só o criador gerencia o grupo. Só o programa sabe quem está logado.
function exigirCriador(grupo, eu) {
  if (grupo.cpf_criador !== eu) throw new ErroApp(403, 'Só quem criou o grupo pode fazer isso.');
  if (grupo.situacao !== 'ativo') throw new ErroApp(400, 'Este grupo está desativado.');
}

// Grupos dos quais o usuário participa.
rotasGrupos.get('/', async (req, res) => {
  const eu = req.usuario.cpf;
  const [linhas] = await pool.query(
    `SELECT g.id, g.nome, g.situacao, g.cpf_criador = :eu AS souCriador,
            (SELECT COUNT(*) FROM participacao p2 WHERE p2.id_grupo = g.id) AS membros
       FROM participacao p
       JOIN grupo g ON g.id = p.id_grupo
      WHERE p.cpf_usuario = :eu
      ORDER BY g.nome`,
    { eu }
  );
  res.json(linhas.map((g) => ({ ...g, souCriador: Boolean(g.souCriador) })));
});

// Cria um grupo (1.2). O criador entra automaticamente como membro, junto com os escolhidos (1.3).
rotasGrupos.post('/', async (req, res) => {
  const eu = req.usuario.cpf;
  const nome = textoObrigatorio(req.body.nome, 'nome do grupo', 80);
  const membros = [...new Set([eu, ...(req.body.membros || []).map(limparCpf)])];

  const [ativos] = await pool.query(
    `SELECT cpf FROM usuario WHERE cpf IN (:membros) AND situacao = 'ativo'`,
    { membros }
  );
  if (ativos.length !== membros.length) throw new ErroApp(400, 'Algum membro escolhido não existe ou está desativado.');

  // Transação: o grupo e as participações são gravados juntos, ou nada é gravado.
  const id = await emTransacao(async (conexao) => {
    const [resultado] = await conexao.query(
      `INSERT INTO grupo (nome, cpf_criador) VALUES (:nome, :eu)`,
      { nome, eu }
    );
    for (const cpf of membros) {
      await conexao.query(
        `INSERT INTO participacao (id_grupo, cpf_usuario) VALUES (:id, :cpf)`,
        { id: resultado.insertId, cpf }
      );
    }
    return resultado.insertId;
  });
  res.status(201).json({ id });
});

// Detalhes e membros do grupo.
rotasGrupos.get('/:id', async (req, res) => {
  const eu = req.usuario.cpf;
  const grupo = await buscarGrupo(idNumerico(req.params.id, 'Grupo'), eu);
  if (!grupo.membro && !req.usuario.admin) throw new ErroApp(403, 'Você não faz parte deste grupo.');

  const [membros] = await pool.query(
    `SELECT u.cpf, u.nome, u.email, u.situacao, p.data_entrada
       FROM participacao p
       JOIN usuario u ON u.cpf = p.cpf_usuario
      WHERE p.id_grupo = :id
      ORDER BY u.cpf = :criador DESC, u.nome`,
    { id: grupo.id, criador: grupo.cpf_criador }
  );
  res.json({ ...grupo, souCriador: grupo.cpf_criador === eu, membros });
});

// Renomeia o grupo (1.7, só o criador).
rotasGrupos.put('/:id', async (req, res) => {
  const eu = req.usuario.cpf;
  const grupo = await buscarGrupo(idNumerico(req.params.id, 'Grupo'), eu);
  exigirCriador(grupo, eu);
  const nome = textoObrigatorio(req.body.nome, 'nome do grupo', 80);
  await pool.query(`UPDATE grupo SET nome = :nome WHERE id = :id`, { nome, id: grupo.id });
  res.json({ ok: true });
});

// Adiciona um membro (1.3 e 1.7, só o criador).
rotasGrupos.post('/:id/membros', async (req, res) => {
  const eu = req.usuario.cpf;
  const grupo = await buscarGrupo(idNumerico(req.params.id, 'Grupo'), eu);
  exigirCriador(grupo, eu);
  const cpf = limparCpf(req.body.cpf);

  const [pessoa] = await pool.query(`SELECT situacao FROM usuario WHERE cpf = :cpf`, { cpf });
  if (!pessoa.length) throw new ErroApp(404, 'Usuário não encontrado.');
  if (pessoa[0].situacao !== 'ativo') throw new ErroApp(400, 'Esta conta está desativada.');

  // Se a pessoa já for membro, a chave composta (id_grupo, cpf_usuario) gera o erro 1062.
  await pool.query(
    `INSERT INTO participacao (id_grupo, cpf_usuario) VALUES (:id, :cpf)`,
    { id: grupo.id, cpf }
  );
  res.status(201).json({ ok: true });
});

// Remove um membro (1.7, só o criador). O criador não pode se remover.
rotasGrupos.delete('/:id/membros/:cpf', async (req, res) => {
  const eu = req.usuario.cpf;
  const grupo = await buscarGrupo(idNumerico(req.params.id, 'Grupo'), eu);
  exigirCriador(grupo, eu);
  const cpf = limparCpf(req.params.cpf);
  if (cpf === grupo.cpf_criador) throw new ErroApp(400, 'O criador não pode ser removido do grupo.');

  const [resultado] = await pool.query(
    `DELETE FROM participacao WHERE id_grupo = :id AND cpf_usuario = :cpf`,
    { id: grupo.id, cpf }
  );
  if (!resultado.affectedRows) throw new ErroApp(404, 'Esta pessoa não faz parte do grupo.');
  res.json({ ok: true });
});

/*
  Denuncia um membro do grupo (1.6).
  O programa confere que denunciante e denunciado participam do grupo;
  o CHECK chk_denuncia_diferentes impede denunciar a si mesmo.
*/
rotasGrupos.post('/:id/denuncias', async (req, res) => {
  const eu = req.usuario.cpf;
  const grupo = await buscarGrupo(idNumerico(req.params.id, 'Grupo'), eu);
  if (!grupo.membro) throw new ErroApp(403, 'Só membros do grupo podem denunciar.');
  const denunciado = limparCpf(req.body.cpf);
  const motivo = textoObrigatorio(req.body.motivo, 'motivo', 100);

  const [participa] = await pool.query(
    `SELECT 1 FROM participacao WHERE id_grupo = :id AND cpf_usuario = :denunciado`,
    { id: grupo.id, denunciado }
  );
  if (!participa.length) throw new ErroApp(400, 'Só é possível denunciar membros deste grupo.');

  await pool.query(
    `INSERT INTO denuncia (cpf_denunciante, cpf_denunciado, id_grupo, motivo)
     VALUES (:eu, :denunciado, :id, :motivo)`,
    { eu, denunciado, id: grupo.id, motivo }
  );
  res.status(201).json({ ok: true });
});
