/*
  Ponto de partida do ChatCPF.

  Um servidor Express que:
  1. entrega a interface (arquivos da pasta public);
  2. responde à API em /api, que conversa com o MySQL.

  Para rodar: npm start (lê as configurações do arquivo .env).
*/
import express from 'express';
import session from 'express-session';
import { fileURLToPath } from 'node:url';
import { pool } from './bd.js';
import { tratadorDeErros } from './erros.js';
import { rotasAutenticacao } from './rotas/autenticacao.js';
import { rotasConversas } from './rotas/conversas.js';
import { rotasMensagens } from './rotas/mensagens.js';
import { rotasUsuarios } from './rotas/usuarios.js';
import { rotasGrupos } from './rotas/grupos.js';
import { rotasAdmin } from './rotas/admin.js';
import { rotasRelatorios } from './rotas/relatorios.js';

const app = express();
const PORTA = Number(process.env.PORT || 3000);

app.use(express.json());

// Sessão: guarda quem está logado. O cookie é httpOnly para o JavaScript da página não conseguir lê-lo.
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'troque-este-segredo-no-arquivo-env',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
  })
);

// Rotas da API.
app.use('/api', rotasAutenticacao);
app.use('/api/conversas', rotasConversas);
app.use('/api/mensagens', rotasMensagens);
app.use('/api/usuarios', rotasUsuarios);
app.use('/api/grupos', rotasGrupos);
app.use('/api/admin', rotasAdmin);
app.use('/api/relatorios', rotasRelatorios);

// Rota de API inexistente.
app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// Interface: arquivos estáticos (HTML, CSS e JavaScript do navegador).
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));

// Qualquer erro das rotas cai aqui e vira uma mensagem amigável.
app.use(tratadorDeErros);

app.listen(PORTA, async () => {
  console.log(`ChatCPF rodando em http://localhost:${PORTA}`);
  try {
    await pool.query('SELECT 1');
    console.log('Conexão com o MySQL: ok');
  } catch (erro) {
    console.error('Não foi possível conectar ao MySQL:', erro.message);
    console.error('Confira se o MySQL está rodando e os dados do arquivo .env.');
  }
});
