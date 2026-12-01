/*
  Relatórios: executa as consultas 2.1 a 2.9 escritas em sql/03_consultas.sql.
  Disponível só para administradores.
  A 2.8 não aparece aqui porque não é um relatório: é a exclusão automática feita pelo evento do banco.
*/
import { Router } from 'express';
import { pool } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin, exigirAdmin } from '../sessao.js';
import { RELATORIOS, lerConsultas } from '../consultas.js';

export const rotasRelatorios = Router();
rotasRelatorios.use(exigirLogin, exigirAdmin);

// Lista os relatórios e se cada um já foi escrito no arquivo SQL.
rotasRelatorios.get('/', async (_req, res) => {
  const consultas = await lerConsultas();
  res.json(
    RELATORIOS.map((r) => {
      const c = consultas[r.codigo];
      return {
        codigo: r.codigo,
        titulo: c?.titulo || r.titulo,
        disponivel: Boolean(c?.sql),
        parametros: c?.parametros || []
      };
    })
  );
});

// Executa um relatório.
rotasRelatorios.get('/:codigo', async (req, res) => {
  const consultas = await lerConsultas();
  const consulta = consultas[req.params.codigo];
  if (!consulta?.sql) {
    throw new ErroApp(404, `A consulta ${req.params.codigo} ainda não foi escrita em sql/03_consultas.sql.`);
  }
  // Segurança: relatórios só leem dados. Qualquer outro comando é recusado.
  if (!/^(SELECT|WITH)\b/i.test(consulta.sql)) {
    throw new ErroApp(400, 'Relatórios só podem conter um SELECT.');
  }

  // Monta os parâmetros. Datas sem hora viram o dia inteiro: início às 00:00:00 e fim às 23:59:59.
  const valores = {};
  for (const nome of consulta.parametros) {
    let valor = String(req.query[nome] ?? '').trim();
    if (!valor) throw new ErroApp(400, `Informe o parâmetro ${nome}.`);
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      valor += nome === 'fim' ? ' 23:59:59' : ' 00:00:00';
    }
    if (nome === 'cpf') valor = valor.replace(/\D/g, '');
    valores[nome] = valor;
  }

  const [linhas, campos] = await pool.query({ sql: consulta.sql, values: valores, rowsAsArray: true });
  res.json({
    colunas: (campos || []).map((c) => c.name),
    linhas
  });
});
