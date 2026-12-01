/*
  Senhas.

  A senha nunca é guardada como texto. O banco guarda um "hash": o resultado de uma
  função que embaralha a senha de um jeito que não pode ser desfeito.
  Para conferir o login, o programa gera o hash da senha digitada e compara com o guardado.

  Usamos o scrypt, que já vem no Node (módulo crypto). Ele é lento de propósito,
  para dificultar quem tentar adivinhar senhas por tentativa e erro.
  O "salt" é um valor aleatório diferente para cada senha: assim, duas pessoas com a
  mesma senha têm hashes diferentes.

  Formato guardado na coluna usuario.senha_hash: salt:hash (os dois em hexadecimal).
*/
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const TAMANHO_HASH = 64;

export async function gerarHash(senha) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(senha, salt, TAMANHO_HASH);
  return `${salt}:${hash.toString('hex')}`;
}

export async function conferirSenha(senha, guardado) {
  const [salt, hashGuardado] = String(guardado || '').split(':');
  if (!salt || !hashGuardado) return false;
  const hash = await scryptAsync(senha, salt, TAMANHO_HASH);
  const esperado = Buffer.from(hashGuardado, 'hex');
  // timingSafeEqual compara em tempo constante, para não dar pistas pelo tempo de resposta.
  return esperado.length === hash.length && timingSafeEqual(esperado, hash);
}
