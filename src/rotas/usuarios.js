/*
  Busca de pessoas e amizades.
  A amizade é a base da consulta 2.2 (usuários com mais amigos).
*/
import { Router } from 'express';
import { pool } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin } from '../sessao.js';
import { limparCpf } from '../validacao.js';

export const rotasUsuarios = Router();
rotasUsuarios.use(exigirLogin);

// Lista pessoas ativas, com busca por nome, e-mail ou CPF.
rotasUsuarios.get('/', async (req, res) => {
  const eu = req.usuario.cpf;
  const termo = String(req.query.busca ?? '').trim();
  const busca = `%${termo}%`;
  const soAmigos = req.query.amigos === '1';

  // EXISTS confere a amizade nos dois sentidos, porque a pessoa pode ter adicionado ou sido adicionada.
  const [linhas] = await pool.query(
    `SELECT u.cpf, u.nome, u.email, u.data_cadastro,
            EXISTS (
              SELECT 1 FROM amizade a
               WHERE (a.cpf_solicitante = :eu AND a.cpf_solicitado = u.cpf)
                  OR (a.cpf_solicitante = u.cpf AND a.cpf_solicitado = :eu)
            ) AS amigo
       FROM usuario u
      WHERE u.situacao = 'ativo'
        AND u.cpf <> :eu
        AND (u.nome LIKE :busca OR u.email LIKE :busca OR u.cpf LIKE :busca)
      ORDER BY u.nome
      LIMIT 100`,
    { eu, busca }
  );
  const pessoas = linhas.map((l) => ({ ...l, amigo: Boolean(l.amigo) }));
  res.json(soAmigos ? pessoas.filter((p) => p.amigo) : pessoas);
});

/*
  Adiciona um amigo. Quem adiciona fica como solicitante.
  O programa confere antes se a amizade já existe em qualquer sentido;
  o gatilho do banco (Passo 8) garante a mesma regra mesmo com acessos simultâneos.
*/
rotasUsuarios.post('/amizades', async (req, res) => {
  const eu = req.usuario.cpf;
  const outro = limparCpf(req.body.cpf);
  if (outro === eu) throw new ErroApp(400, 'Você não pode ser amigo de si mesmo.');

  const [pessoa] = await pool.query(`SELECT situacao FROM usuario WHERE cpf = :outro`, { outro });
  if (!pessoa.length) throw new ErroApp(404, 'Usuário não encontrado.');
  if (pessoa[0].situacao !== 'ativo') throw new ErroApp(400, 'Esta conta está desativada.');

  const [existe] = await pool.query(
    `SELECT 1 FROM amizade
      WHERE (cpf_solicitante = :eu AND cpf_solicitado = :outro)
         OR (cpf_solicitante = :outro AND cpf_solicitado = :eu)`,
    { eu, outro }
  );
  if (existe.length) throw new ErroApp(409, 'Vocês já são amigos.');

  await pool.query(
    `INSERT INTO amizade (cpf_solicitante, cpf_solicitado) VALUES (:eu, :outro)`,
    { eu, outro }
  );
  res.status(201).json({ ok: true });
});
