/*
  Transforma um usuário já cadastrado em administrador.
  Serve para criar o primeiro administrador, já que só administradores cadastram outros.
  Uso: npm run criar-admin -- 12345678901 "Moderador"
*/
import { pool } from '../bd.js';

const cpf = String(process.argv[2] ?? '').replace(/\D/g, '');
const cargo = process.argv[3] || null;

if (cpf.length !== 11) {
  console.error('Uso: npm run criar-admin -- CPF "Cargo"');
  process.exit(1);
}

try {
  await pool.query(
    `INSERT INTO administrador (cpf_administrador, cargo) VALUES (:cpf, :cargo)`,
    { cpf, cargo }
  );
  console.log(`O usuário ${cpf} agora é administrador.`);
} catch (erro) {
  if (erro.errno === 1452) console.error('Este CPF não está cadastrado. Crie a conta pela interface primeiro.');
  else if (erro.errno === 1062) console.error('Este usuário já é administrador.');
  else console.error(erro.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
