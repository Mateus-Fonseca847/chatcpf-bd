/*
  Leitura das consultas do arquivo sql/03_consultas.sql.

  As consultas 2.1 a 2.9 são escritas no arquivo SQL, e não aqui. O programa lê o arquivo
  e separa cada consulta pelo marcador "-- @consulta 2.x". Assim, a mesma consulta que
  é testada no Workbench é a que roda na interface.

  O arquivo é lido de novo a cada pedido: ao salvar uma alteração no .sql, ela já vale
  na próxima vez que o relatório for aberto, sem reiniciar o servidor.
*/
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ARQUIVO = fileURLToPath(new URL('../sql/03_consultas.sql', import.meta.url));

// Títulos padrão, tirados do enunciado. Um "-- @titulo" no arquivo substitui o título.
export const RELATORIOS = [
  { codigo: '2.1', titulo: 'Percentual de mensagens que cada usuário recebe' },
  { codigo: '2.2', titulo: 'Usuários com mais amigos' },
  { codigo: '2.3', titulo: 'Quantidade de usuários em cada grupo' },
  { codigo: '2.4', titulo: 'Usuários com mais de 3 denúncias' },
  { codigo: '2.5', titulo: 'Motivos mais comuns de denúncia' },
  { codigo: '2.6', titulo: 'Usuários que estão em mais grupos' },
  { codigo: '2.7', titulo: 'Usuário há mais tempo sem enviar mensagens' },
  { codigo: '2.9', titulo: 'Mensagens enviadas ou recebidas por um usuário em um período' }
];

// Tira os comentários para descobrir se sobrou algum SQL de verdade.
function semComentarios(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((linha) => !linha.trim().startsWith('--'))
    .join('\n')
    .trim();
}

export async function lerConsultas() {
  let conteudo = '';
  try {
    conteudo = await readFile(ARQUIVO, 'utf8');
  } catch {
    return {};
  }

  const consultas = {};
  const partes = conteudo.split(/^\s*--\s*@consulta\s+/m).slice(1);
  for (const parte of partes) {
    const [primeiraLinha, ...resto] = parte.split('\n');
    const codigo = primeiraLinha.trim();
    const corpo = resto.join('\n');
    const titulo = corpo.match(/^\s*--\s*@titulo\s+(.+)$/m)?.[1]?.trim();
    const sql = semComentarios(corpo).replace(/;\s*$/, '');
    // Parâmetros escritos como :nome (ex.: :cpf, :inicio, :fim na consulta 2.9).
    const parametros = [...new Set([...sql.matchAll(/(?<![\w:]):([a-z_]+)/g)].map((m) => m[1]))];
    consultas[codigo] = { titulo, sql, parametros };
  }
  return consultas;
}
