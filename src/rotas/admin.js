/*
  Área do administrador.
  Requisitos 1.1 (cadastrar administradores), 1.11 (administrador também é usuário comum)
  e 1.12 (desativar contas e grupos).
*/
import { Router } from 'express';
import { pool } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin, exigirAdmin } from '../sessao.js';
import { limparCpf, idNumerico } from '../validacao.js';

export const rotasAdmin = Router();
rotasAdmin.use(exigirLogin, exigirAdmin);

function situacaoValida(valor) {
  if (!['ativo', 'desativado'].includes(valor)) throw new ErroApp(400, 'Situação inválida.');
  return valor;
}

// Todos os usuários, inclusive os desativados.
rotasAdmin.get('/usuarios', async (req, res) => {
  const busca = `%${String(req.query.busca ?? '').trim()}%`;
  const [linhas] = await pool.query(
    `SELECT u.cpf, u.nome, u.email, u.situacao, u.data_cadastro,
            a.cpf_administrador IS NOT NULL AS admin, a.cargo
       FROM usuario u
       LEFT JOIN administrador a ON a.cpf_administrador = u.cpf
      WHERE u.nome LIKE :busca OR u.email LIKE :busca OR u.cpf LIKE :busca
      ORDER BY u.nome`,
    { busca }
  );
  res.json(linhas.map((l) => ({ ...l, admin: Boolean(l.admin) })));
});

// Ativa ou desativa uma conta (1.12). Nada é apagado.
rotasAdmin.put('/usuarios/:cpf/situacao', async (req, res) => {
  const cpf = limparCpf(req.params.cpf);
  const situacao = situacaoValida(req.body.situacao);
  if (cpf === req.usuario.cpf) throw new ErroApp(400, 'Você não pode desativar a própria conta.');
  const [resultado] = await pool.query(
    `UPDATE usuario SET situacao = :situacao WHERE cpf = :cpf`,
    { situacao, cpf }
  );
  if (!resultado.affectedRows) throw new ErroApp(404, 'Usuário não encontrado.');
  res.json({ ok: true });
});

// Transforma um usuário existente em administrador (1.1 e 1.11).
rotasAdmin.post('/administradores', async (req, res) => {
  const cpf = limparCpf(req.body.cpf);
  const cargo = String(req.body.cargo ?? '').trim().slice(0, 60) || null;
  // Se o CPF não existir em usuario, a chave estrangeira gera o erro 1452.
  await pool.query(
    `INSERT INTO administrador (cpf_administrador, cargo) VALUES (:cpf, :cargo)`,
    { cpf, cargo }
  );
  res.status(201).json({ ok: true });
});

// Todos os grupos, inclusive os desativados.
rotasAdmin.get('/grupos', async (_req, res) => {
  const [linhas] = await pool.query(
    `SELECT g.id, g.nome, g.situacao, g.data_criacao, u.nome AS nome_criador,
            (SELECT COUNT(*) FROM participacao p WHERE p.id_grupo = g.id) AS membros
       FROM grupo g
       JOIN usuario u ON u.cpf = g.cpf_criador
      ORDER BY g.nome`
  );
  res.json(linhas);
});

// Ativa ou desativa um grupo (1.12).
rotasAdmin.put('/grupos/:id/situacao', async (req, res) => {
  const id = idNumerico(req.params.id, 'Grupo');
  const situacao = situacaoValida(req.body.situacao);
  const [resultado] = await pool.query(
    `UPDATE grupo SET situacao = :situacao WHERE id = :id`,
    { situacao, id }
  );
  if (!resultado.affectedRows) throw new ErroApp(404, 'Grupo não encontrado.');
  res.json({ ok: true });
});
