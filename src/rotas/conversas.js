/*
  Conversas: a lista da tela inicial e as mensagens de cada conversa.

  Uma mensagem aparece na caixa de alguém quando ele é o remetente, o destinatário
  ou membro do grupo que a recebeu, e quando ele NÃO a excluiu.
  "Não excluiu" = não existe linha em mensagem_excluida para aquela mensagem e aquele
  usuário (requisito 1.8). É o NOT EXISTS que aparece em todas as consultas abaixo.
*/
import { Router } from 'express';
import { pool } from '../bd.js';
import { ErroApp } from '../erros.js';
import { exigirLogin } from '../sessao.js';
import { limparCpf, idNumerico } from '../validacao.js';

export const rotasConversas = Router();
rotasConversas.use(exigirLogin);

const NAO_EXCLUIDA = `NOT EXISTS (
  SELECT 1 FROM mensagem_excluida x
   WHERE x.id_mensagem = m.id AND x.cpf_usuario = :eu
)`;

// Lista de conversas: uma linha por pessoa e uma por grupo, com a última mensagem.
rotasConversas.get('/', async (req, res) => {
  const eu = req.usuario.cpf;

  // Conversas diretas. O "parceiro" é a outra pessoa da conversa.
  // ROW_NUMBER numera as mensagens de cada parceiro da mais nova para a mais antiga;
  // rn = 1 é a última mensagem de cada conversa.
  const [diretas] = await pool.query(
    `SELECT t.parceiro, u.nome, u.situacao, t.id, t.texto, t.data_envio, t.cpf_remetente
       FROM (
         SELECT m.id, m.texto, m.data_envio, m.cpf_remetente,
                CASE WHEN m.cpf_remetente = :eu THEN e.cpf_destinatario ELSE m.cpf_remetente END AS parceiro,
                ROW_NUMBER() OVER (
                  PARTITION BY CASE WHEN m.cpf_remetente = :eu THEN e.cpf_destinatario ELSE m.cpf_remetente END
                  ORDER BY m.data_envio DESC, m.id DESC
                ) AS rn
           FROM mensagem m
           JOIN entrega e ON e.id_mensagem = m.id
          WHERE e.cpf_destinatario IS NOT NULL
            AND (m.cpf_remetente = :eu OR e.cpf_destinatario = :eu)
            AND ${NAO_EXCLUIDA}
       ) t
       JOIN usuario u ON u.cpf = t.parceiro
      WHERE t.rn = 1`,
    { eu }
  );

  // Grupos dos quais o usuário participa, com a última mensagem de cada um (se houver).
  const [grupos] = await pool.query(
    `SELECT g.id, g.nome, g.situacao, g.data_criacao,
            ult.id AS id_mensagem, ult.texto, ult.data_envio, ult.cpf_remetente, ult.nome_remetente
       FROM participacao p
       JOIN grupo g ON g.id = p.id_grupo
       LEFT JOIN (
         SELECT e.id_grupo, m.id, m.texto, m.data_envio, m.cpf_remetente, u.nome AS nome_remetente,
                ROW_NUMBER() OVER (PARTITION BY e.id_grupo ORDER BY m.data_envio DESC, m.id DESC) AS rn
           FROM entrega e
           JOIN mensagem m ON m.id = e.id_mensagem
           JOIN usuario u ON u.cpf = m.cpf_remetente
          WHERE e.id_grupo IS NOT NULL
            AND ${NAO_EXCLUIDA}
       ) ult ON ult.id_grupo = g.id AND ult.rn = 1
      WHERE p.cpf_usuario = :eu`,
    { eu }
  );

  const conversas = [
    ...diretas.map((d) => ({
      tipo: 'usuario',
      chave: d.parceiro,
      nome: d.parceiro === eu ? `${d.nome} (você)` : d.nome,
      situacao: d.situacao,
      ultima: { texto: d.texto, data: d.data_envio, minha: d.cpf_remetente === eu }
    })),
    ...grupos.map((g) => ({
      tipo: 'grupo',
      chave: String(g.id),
      nome: g.nome,
      situacao: g.situacao,
      criado: g.data_criacao,
      ultima: g.id_mensagem
        ? { texto: g.texto, data: g.data_envio, minha: g.cpf_remetente === eu, autor: g.nome_remetente }
        : null
    }))
  ];

  // Mais recentes primeiro; grupos sem mensagens vão para o fim.
  conversas.sort((a, b) => {
    const da = a.ultima ? new Date(a.ultima.data) : new Date(0);
    const db = b.ultima ? new Date(b.ultima.data) : new Date(0);
    return db - da;
  });
  res.json(conversas);
});

// Mensagens de uma conversa direta com outra pessoa (ou consigo mesmo, requisito 1.10).
rotasConversas.get('/usuario/:cpf', async (req, res) => {
  const eu = req.usuario.cpf;
  const outro = limparCpf(req.params.cpf);

  const [pessoas] = await pool.query(
    `SELECT cpf, nome, email, situacao FROM usuario WHERE cpf = :outro`,
    { outro }
  );
  if (!pessoas.length) throw new ErroApp(404, 'Usuário não encontrado.');

  const [mensagens] = await pool.query(
    `SELECT DISTINCT m.id, m.texto, m.data_envio, m.data_edicao, m.cpf_remetente, u.nome AS nome_remetente
       FROM mensagem m
       JOIN entrega e ON e.id_mensagem = m.id
       JOIN usuario u ON u.cpf = m.cpf_remetente
      WHERE e.cpf_destinatario IS NOT NULL
        AND (
              (m.cpf_remetente = :eu AND e.cpf_destinatario = :outro)
           OR (m.cpf_remetente = :outro AND e.cpf_destinatario = :eu)
        )
        AND ${NAO_EXCLUIDA}
      ORDER BY m.data_envio, m.id`,
    { eu, outro }
  );

  const [amizade] = await pool.query(
    `SELECT 1 FROM amizade
      WHERE (cpf_solicitante = :eu AND cpf_solicitado = :outro)
         OR (cpf_solicitante = :outro AND cpf_solicitado = :eu)`,
    { eu, outro }
  );

  res.json({
    tipo: 'usuario',
    contato: { ...pessoas[0], euMesmo: outro === eu, amigo: amizade.length > 0 },
    mensagens
  });
});

// Mensagens de um grupo. Só membros podem ver.
rotasConversas.get('/grupo/:id', async (req, res) => {
  const eu = req.usuario.cpf;
  const id = idNumerico(req.params.id, 'Grupo');

  const [grupos] = await pool.query(
    `SELECT g.id, g.nome, g.situacao, g.cpf_criador,
            (SELECT COUNT(*) FROM participacao p WHERE p.id_grupo = g.id) AS membros,
            EXISTS (SELECT 1 FROM participacao p WHERE p.id_grupo = g.id AND p.cpf_usuario = :eu) AS membro
       FROM grupo g WHERE g.id = :id`,
    { id, eu }
  );
  if (!grupos.length) throw new ErroApp(404, 'Grupo não encontrado.');
  if (!grupos[0].membro) throw new ErroApp(403, 'Você não faz parte deste grupo.');

  const [mensagens] = await pool.query(
    `SELECT m.id, m.texto, m.data_envio, m.data_edicao, m.cpf_remetente, u.nome AS nome_remetente
       FROM entrega e
       JOIN mensagem m ON m.id = e.id_mensagem
       JOIN usuario u ON u.cpf = m.cpf_remetente
      WHERE e.id_grupo = :id
        AND ${NAO_EXCLUIDA}
      ORDER BY m.data_envio, m.id`,
    { id, eu }
  );

  const g = grupos[0];
  res.json({
    tipo: 'grupo',
    grupo: { id: g.id, nome: g.nome, situacao: g.situacao, membros: g.membros, souCriador: g.cpf_criador === eu },
    mensagens
  });
});
