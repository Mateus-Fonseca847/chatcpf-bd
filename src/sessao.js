/*
  Controle de acesso.

  Depois do login, o CPF fica guardado na sessão (um registro do lado do servidor,
  ligado ao navegador por um cookie). A cada pedido, o usuário é carregado de novo
  do banco, para que uma conta desativada pelo administrador perca o acesso na hora.
*/
import { pool } from './bd.js';
import { ErroApp } from './erros.js';

export async function carregarUsuario(cpf) {
  const [linhas] = await pool.query(
    `SELECT u.cpf, u.nome, u.email, u.situacao, u.data_cadastro,
            a.cpf_administrador IS NOT NULL AS admin, a.cargo
       FROM usuario u
       LEFT JOIN administrador a ON a.cpf_administrador = u.cpf
      WHERE u.cpf = :cpf`,
    { cpf }
  );
  if (!linhas.length) return null;
  const u = linhas[0];
  return { ...u, admin: Boolean(u.admin) };
}

// Exige que exista alguém logado e com a conta ativa (requisito 1.12).
export async function exigirLogin(req, _res, next) {
  const cpf = req.session?.cpf;
  if (!cpf) throw new ErroApp(401, 'Faça login para continuar.');
  const usuario = await carregarUsuario(cpf);
  if (!usuario || usuario.situacao !== 'ativo') {
    req.session.destroy(() => {});
    throw new ErroApp(401, 'Sua conta está desativada ou não existe mais.');
  }
  req.usuario = usuario;
  next();
}

// Exige que o usuário logado seja administrador (requisitos 1.11 e 1.12).
export function exigirAdmin(req, _res, next) {
  if (!req.usuario?.admin) throw new ErroApp(403, 'Apenas administradores podem fazer isso.');
  next();
}
