/*
  Gera o hash de uma senha, para usar nos dados de teste (sql/02_dados_teste.sql).
  Uso: npm run hash-senha -- minhaSenha

  O mesmo hash pode ser repetido em vários usuários de teste: todos terão a mesma senha.
*/
import { gerarHash } from '../senha.js';

const senha = process.argv[2];
if (!senha) {
  console.error('Uso: npm run hash-senha -- suaSenha');
  process.exit(1);
}
console.log(await gerarHash(senha));
