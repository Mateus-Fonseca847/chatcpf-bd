/*
  Validações feitas pelo programa antes de chegar ao banco.
  Elas servem para dar mensagens claras; o banco continua garantindo as regras
  com NOT NULL, UNIQUE, CHECK e chaves estrangeiras.
*/
import { ErroApp } from './erros.js';

// Aceita o CPF com ou sem pontos e traço e devolve só os 11 números.
export function limparCpf(valor) {
  const cpf = String(valor ?? '').replace(/\D/g, '');
  if (cpf.length !== 11) throw new ErroApp(400, 'CPF inválido: use exatamente 11 números.');
  return cpf;
}

// Texto obrigatório, sem espaços nas pontas e com tamanho máximo.
export function textoObrigatorio(valor, campo, maximo) {
  const texto = String(valor ?? '').trim();
  if (!texto) throw new ErroApp(400, `Preencha o campo ${campo}.`);
  if (maximo && texto.length > maximo) throw new ErroApp(400, `O campo ${campo} aceita no máximo ${maximo} caracteres.`);
  return texto;
}

export function emailValido(valor) {
  const email = textoObrigatorio(valor, 'e-mail', 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroApp(400, 'E-mail inválido.');
  return email;
}

export function senhaValida(valor) {
  const senha = String(valor ?? '');
  if (senha.length < 6) throw new ErroApp(400, 'A senha precisa ter pelo menos 6 caracteres.');
  if (senha.length > 72) throw new ErroApp(400, 'A senha pode ter no máximo 72 caracteres.');
  return senha;
}

export function idNumerico(valor, campo = 'id') {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErroApp(400, `${campo} inválido.`);
  return id;
}
