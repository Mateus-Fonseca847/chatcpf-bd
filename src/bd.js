/*
  Conexão com o MySQL.

  Usa um "pool de conexões": um conjunto de conexões que ficam abertas
  e são reaproveitadas, em vez de abrir e fechar uma conexão a cada comando.
  Os dados de acesso vêm do arquivo .env, que não vai para o Git.
*/
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'chatcpf',
  // Permite escrever os parâmetros como :nome em vez de ?, o que deixa as consultas mais legíveis.
  // Os valores continuam sendo enviados separados do SQL, o que impede a injeção de SQL.
  namedPlaceholders: true,
  // Usa utf8mb4 para acentos e emojis, igual ao banco.
  charset: 'utf8mb4',
  connectionLimit: 10
});

/*
  Executa uma função dentro de uma transação (bloco "tudo ou nada").
  Se qualquer comando falhar, o ROLLBACK desfaz tudo o que foi feito no bloco.
  Usada, por exemplo, no envio de uma mensagem para vários destinos (requisito 1.9).
*/
export async function emTransacao(funcao) {
  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();
    const resultado = await funcao(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    // Devolve a conexão ao pool, mesmo se der erro.
    conexao.release();
  }
}
