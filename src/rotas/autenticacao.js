/*
  Cadastro, login, logout e dados do próprio usuário.
  Requisitos 1.1 (cadastro de usuários), 1.7 (gerenciar os próprios dados) e 1.12 (conta desativada não entra).
*/
import { Router } from 'express';
import { pool } from '../bd.js';
import { ErroApp } from '../erros.js';
import { gerarHash, conferirSenha } from '../senha.js';
import { exigirLogin, carregarUsuario } from '../sessao.js';
import { limparCpf, textoObrigatorio, emailValido, senhaValida } from '../validacao.js';

export const rotasAutenticacao = Router();

// Cria uma conta nova (requisito 1.1). Todo usuário nasce 'ativo' pelo DEFAULT da tabela.
rotasAutenticacao.post('/cadastro', async (req, res) => {
  const cpf = limparCpf(req.body.cpf);
  const nome = textoObrigatorio(req.body.nome, 'nome', 100);
  const email = emailValido(req.body.email);
  const senha = senhaValida(req.body.senha);
  const senhaHash = await gerarHash(senha);

  // Se o CPF ou o e-mail já existirem, o MySQL devolve o erro 1062 (UNIQUE / PRIMARY KEY).
  await pool.query(
    `INSERT INTO usuario (cpf, nome, email, senha_hash) VALUES (:cpf, :nome, :email, :senhaHash)`,
    { cpf, nome, email, senhaHash }
  );

  req.session.cpf = cpf;
  res.status(201).json(await carregarUsuario(cpf));
});

// Login com CPF e senha.
rotasAutenticacao.post('/login', async (req, res) => {
  const cpf = limparCpf(req.body.cpf);
  const senha = String(req.body.senha ?? '');
  const [linhas] = await pool.query(
    `SELECT senha_hash, situacao FROM usuario WHERE cpf = :cpf`,
    { cpf }
  );
  // A mesma mensagem para CPF inexistente e senha errada, para não revelar quais CPFs existem.
  if (!linhas.length || !(await conferirSenha(senha, linhas[0].senha_hash))) {
    throw new ErroApp(401, 'CPF ou senha incorretos.');
  }
  if (linhas[0].situacao !== 'ativo') {
    throw new ErroApp(403, 'Esta conta foi desativada por um administrador.');
  }
  req.session.cpf = cpf;
  res.json(await carregarUsuario(cpf));
});

rotasAutenticacao.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// Dados de quem está logado.
rotasAutenticacao.get('/eu', exigirLogin, (req, res) => {
  res.json(req.usuario);
});

// Altera nome, e-mail e, opcionalmente, a senha (requisito 1.7).
rotasAutenticacao.put('/eu', exigirLogin, async (req, res) => {
  const nome = textoObrigatorio(req.body.nome, 'nome', 100);
  const email = emailValido(req.body.email);
  const cpf = req.usuario.cpf;

  if (req.body.novaSenha) {
    const novaSenha = senhaValida(req.body.novaSenha);
    const [linhas] = await pool.query(`SELECT senha_hash FROM usuario WHERE cpf = :cpf`, { cpf });
    if (!(await conferirSenha(String(req.body.senhaAtual ?? ''), linhas[0].senha_hash))) {
      throw new ErroApp(400, 'A senha atual não confere.');
    }
    const senhaHash = await gerarHash(novaSenha);
    await pool.query(
      `UPDATE usuario SET nome = :nome, email = :email, senha_hash = :senhaHash WHERE cpf = :cpf`,
      { nome, email, senhaHash, cpf }
    );
  } else {
    await pool.query(
      `UPDATE usuario SET nome = :nome, email = :email WHERE cpf = :cpf`,
      { nome, email, cpf }
    );
  }
  res.json(await carregarUsuario(cpf));
});
