/*
  Interface do ChatCPF (roda no navegador).

  É uma "página única": em vez de carregar uma página nova a cada clique, o JavaScript
  troca o conteúdo da tela conforme o endereço depois do # (ex.: #/conversas, #/chat/u/CPF).
  Todos os dados vêm da API do servidor (/api/...), que conversa com o MySQL.
*/
'use strict';

(() => {
  const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
  const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

  const tela = $('#tela');
  const abasEl = $('#abas');
  const folhaEl = $('#folha');
  const fundoFolha = $('#fundo-folha');
  const avisoEl = $('#aviso');

  // Estado geral da interface.
  const estado = {
    eu: null,            // usuário logado
    timer: null,         // atualização automática da tela atual
    rascunho: null,      // destinos e texto levados do chat para "Nova mensagem"
    adminAba: 'usuarios',
    filtroConversas: 'todas',
    filtroContatos: 'todos'
  };

  /* ---------------- Ícones (SVG) ---------------- */
  const svg = (corpo, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${corpo}</svg>`;
  const I = {
    conversas: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/>'),
    pessoas: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.3.1 4 1.6 4.5 4.3"/>'),
    grupos: svg('<circle cx="12" cy="7.5" r="3"/><path d="M6.5 19.5c.5-3.3 2.7-5.2 5.5-5.2s5 1.9 5.5 5.2"/><circle cx="5" cy="9.5" r="2.2"/><path d="M1.8 17.5c.3-2.2 1.6-3.6 3.4-3.8"/><circle cx="19" cy="9.5" r="2.2"/><path d="M22.2 17.5c-.3-2.2-1.6-3.6-3.4-3.8"/>'),
    ajustes: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    escudo: svg('<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
    lupa: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    escrever: svg('<path d="M12 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V12"/><path d="M18.4 3.6a2 2 0 0 1 2.9 2.9L12.5 15.3 9 16l.7-3.5z"/>'),
    mais: svg('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="12" r=".6" fill="currentColor"/><circle cx="12" cy="12" r=".6" fill="currentColor"/><circle cx="16" cy="12" r=".6" fill="currentColor"/>'),
    soma: svg('<path d="M12 5v14M5 12h14"/>'),
    enviar: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 'stroke-width="2.4"'),
    voltar: svg('<path d="M15 5l-7 7 7 7"/>', 'stroke-width="2.4"'),
    fechar: svg('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="3"'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="3"'),
    seta: svg('<path d="M9 5l7 7-7 7"/>', 'stroke-width="2.4"'),
    calendario: svg('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    balao: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z"/>'),
    adicionar: svg('<circle cx="10" cy="8" r="3.4"/><path d="M4 19c.7-3.3 3-5 6-5s4.6 1 5.5 2.5M18 13v6M15 16h6"/>'),
    lapis: svg('<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/>'),
    bandeira: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>')
  };

  const SETA = '<svg class="seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  /* ---------------- Utilidades ---------------- */

  // Escapa texto antes de colocar no HTML: impede que uma mensagem com <script> vire código.
  const esc = (valor) =>
    String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Chamada à API. Devolve o JSON ou lança um erro com a mensagem do servidor.
  async function api(metodo, url, corpo) {
    const resposta = await fetch('/api' + url, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : {},
      body: corpo ? JSON.stringify(corpo) : undefined,
      credentials: 'same-origin'
    });
    let dados = null;
    try { dados = await resposta.json(); } catch { /* resposta sem corpo */ }
    if (!resposta.ok) {
      const erro = new Error(dados?.erro || 'Falha na comunicação com o servidor.');
      erro.status = resposta.status;
      if (resposta.status === 401 && estado.eu) {
        estado.eu = null;
        ir('#/entrar');
      }
      throw erro;
    }
    return dados;
  }

  let avisoTimer;
  function aviso(mensagem, erro = false) {
    avisoEl.textContent = mensagem;
    avisoEl.classList.toggle('erro', erro);
    avisoEl.classList.add('mostrar');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => avisoEl.classList.remove('mostrar'), erro ? 4200 : 2600);
  }

  const CORES = ['#0a7aff', '#ff6b3d', '#1d9f55', '#9b51e0', '#e0457b', '#00a3bf', '#f2a20c', '#5b6cff', '#d94b4b', '#2f9e8f', '#b8618f', '#6a8f1f'];
  function corDe(chave) {
    let h = 0;
    for (const c of String(chave)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return CORES[h % CORES.length];
  }
  function iniciais(nome) {
    const partes = String(nome || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/);
    return ((partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
  }
  const avatar = (nome, chave, classes = '') =>
    `<span class="avatar ${classes}" style="--c:${corDe(chave)}" aria-hidden="true">${esc(iniciais(nome))}</span>`;

  const formatarCpf = (cpf) => String(cpf).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');

  function mascaraCpf(input) {
    input.addEventListener('input', () => {
      const n = input.value.replace(/\D/g, '').slice(0, 11);
      input.value = n
        .replace(/^(\d{3})(\d)/, '$1.$2')
        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1-$2');
    });
  }

  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diasAtras = (d) => Math.round((inicioDia(new Date()) - inicioDia(d)) / 86400000);
  const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Horário curto da lista de conversas: hora, "Ontem", dia da semana ou data.
  function horaLista(valor) {
    if (!valor) return '';
    const d = new Date(valor);
    const n = diasAtras(d);
    if (n === 0) return hora(d);
    if (n === 1) return 'Ontem';
    if (n < 7) return DIAS[d.getDay()];
    return d.toLocaleDateString('pt-BR');
  }
  // Separador de dia dentro da conversa.
  function rotuloDia(valor) {
    const d = new Date(valor);
    const n = diasAtras(d);
    if (n === 0) return 'Hoje';
    if (n === 1) return 'Ontem';
    if (n < 7) return DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1);
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const dataCurta = (valor) => new Date(valor).toLocaleDateString('pt-BR');
  const mesAno = (valor) => new Date(valor).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

  // Ajusta a altura da caixa de texto conforme o conteúdo.
  function autoAltura(textarea, minimo = 36) {
    textarea.style.height = minimo + 'px';
    textarea.style.height = Math.min(textarea.scrollHeight + 2, 140) + 'px';
  }

  /* ---------------- Folha inferior ---------------- */
  function abrirFolha(html) {
    folhaEl.innerHTML = html;
    folhaEl.hidden = false;
    fundoFolha.hidden = false;
    const primeiro = folhaEl.querySelector('input, textarea, select');
    if (primeiro) setTimeout(() => primeiro.focus(), 260);
    return folhaEl;
  }
  function fecharFolha() {
    folhaEl.hidden = true;
    fundoFolha.hidden = true;
    folhaEl.innerHTML = '';
  }
  fundoFolha.addEventListener('click', fecharFolha);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !folhaEl.hidden) fecharFolha(); });

  // Confirmação simples em folha, no lugar do confirm() do navegador.
  function confirmar(titulo, descricao, rotulo, perigo = true) {
    return new Promise((resolve) => {
      abrirFolha(`
        <h3>${esc(titulo)}</h3>
        <p class="descricao">${esc(descricao)}</p>
        <div class="botoes">
          <button class="botao ${perigo ? 'perigo' : ''}" data-r="sim">${esc(rotulo)}</button>
          <button class="botao secundario" data-r="nao">Cancelar</button>
        </div>`);
      folhaEl.addEventListener('click', function f(e) {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        folhaEl.removeEventListener('click', f);
        fecharFolha();
        resolve(b.dataset.r === 'sim');
      });
    });
  }

  /* ---------------- Navegação ---------------- */
  const ir = (hash) => { if (location.hash === hash) rotear(); else location.hash = hash; };

  function montar(html, aba) {
    tela.innerHTML = html;
    tela.style.animation = 'none';
    void tela.offsetWidth;
    tela.style.animation = '';
    desenharAbas(aba);
  }

  function desenharAbas(ativa) {
    if (!ativa || !estado.eu) { abasEl.hidden = true; return; }
    const abas = [
      ['contatos', 'Contatos', I.pessoas],
      ['conversas', 'Conversas', I.conversas],
      ['grupos', 'Grupos', I.grupos],
      ['ajustes', 'Ajustes', I.ajustes]
    ];
    if (estado.eu.admin) abas.push(['admin', 'Admin', I.escudo]);
    abasEl.innerHTML = abas
      .map(([id, rotulo, icone]) =>
        `<button class="aba ${id === ativa ? 'ativa' : ''}" data-ir="#/${id}" ${id === ativa ? 'aria-current="page"' : ''}>${icone}<span>${rotulo}</span></button>`)
      .join('');
    abasEl.hidden = false;
  }

  function repetir(funcao, ms) {
    clearInterval(estado.timer);
    // Erros da atualização automática são ignorados: a próxima tentativa tenta de novo.
    estado.timer = setInterval(() => { if (!document.hidden && folhaEl.hidden) Promise.resolve(funcao()).catch(() => {}); }, ms);
  }

  document.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-ir]');
    if (!alvo) return;
    e.preventDefault();
    const destino = alvo.dataset.ir;
    if (destino === 'voltar') {
      if (history.length > 1) history.back(); else ir('#/conversas');
    } else {
      ir(destino);
    }
  });

  window.addEventListener('hashchange', rotear);

  async function rotear() {
    clearInterval(estado.timer);
    fecharFolha();
    const hash = location.hash || '#/conversas';

    if (!estado.eu && hash !== '#/entrar') {
      try { estado.eu = await api('GET', '/eu'); } catch { /* sem sessão */ }
      if (!estado.eu) return ir('#/entrar');
    }
    const [, rota, a, b] = hash.split('/');
    try {
      switch (rota) {
        case 'entrar': return telaEntrar();
        case 'conversas': return telaConversas();
        case 'chat': return telaChat(a === 'g' ? 'grupo' : 'usuario', b);
        case 'contatos': return telaContatos();
        case 'grupos': return telaGrupos();
        case 'grupo': return telaGrupo(a);
        case 'nova': return telaNova();
        case 'ajustes': return telaAjustes();
        case 'admin': return estado.eu.admin ? telaAdmin() : ir('#/conversas');
        default: return ir('#/conversas');
      }
    } catch (erro) {
      aviso(erro.message, true);
    }
  }

  /* ================================================================
     ENTRADA: login e cadastro (requisito 1.1)
     ================================================================ */
  function telaEntrar(modo = 'entrar') {
    estado.eu = null;
    const criar = modo === 'criar';
    montar(`
      <div class="entrada">
        <div class="marca">
          <div class="logo">${I.balao}</div>
          <h1>ChatCPF</h1>
          <p>Uma conta por pessoa, identificada pelo CPF.</p>
        </div>
        <div class="segmentos" role="tablist">
          <button type="button" class="${criar ? '' : 'ativo'}" data-modo="entrar" role="tab" aria-selected="${!criar}">Entrar</button>
          <button type="button" class="${criar ? 'ativo' : ''}" data-modo="criar" role="tab" aria-selected="${criar}">Criar conta</button>
        </div>
        <form id="form-entrada" novalidate>
          ${criar ? `
            <label class="campo"><span>Nome</span><input id="f-nome" autocomplete="name" maxlength="100" required></label>
            <label class="campo"><span>E-mail</span><input id="f-email" type="email" autocomplete="email" maxlength="120" required></label>` : ''}
          <label class="campo"><span>CPF</span><input id="f-cpf" inputmode="numeric" autocomplete="username" placeholder="000.000.000-00" required></label>
          <label class="campo"><span>Senha</span><input id="f-senha" type="password" autocomplete="${criar ? 'new-password' : 'current-password'}" placeholder="${criar ? 'Pelo menos 6 caracteres' : ''}" required></label>
          <p class="erro-form" id="f-erro"></p>
          <button class="botao" type="submit">${criar ? 'Criar conta' : 'Entrar'}</button>
        </form>
        <p class="nota">${criar ? 'Cada CPF só pode ter uma conta.' : 'Use o CPF e a senha cadastrados.'}</p>
      </div>`);
    mascaraCpf($('#f-cpf'));
    $$('[data-modo]').forEach((b) => b.addEventListener('click', () => telaEntrar(b.dataset.modo)));
    $('#form-entrada').addEventListener('submit', async (e) => {
      e.preventDefault();
      const botao = e.target.querySelector('button[type=submit]');
      botao.disabled = true;
      $('#f-erro').textContent = '';
      try {
        const corpo = { cpf: $('#f-cpf').value, senha: $('#f-senha').value };
        if (criar) Object.assign(corpo, { nome: $('#f-nome').value, email: $('#f-email').value });
        estado.eu = await api('POST', criar ? '/cadastro' : '/login', corpo);
        ir('#/conversas');
      } catch (erro) {
        $('#f-erro').textContent = erro.message;
        botao.disabled = false;
      }
    });
  }

  /* ================================================================
     CONVERSAS: lista principal
     ================================================================ */
  async function telaConversas() {
    montar(`
      <div class="topo">
        <button class="icone-botao" id="opcoes" aria-label="Opções">${I.mais}</button>
        <div class="acoes">
          <button class="icone-botao" data-ir="#/nova" aria-label="Nova mensagem">${I.escrever}</button>
        </div>
      </div>
      <h1 class="titulo-grande">Conversas</h1>
      <div class="busca-linha"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar" aria-label="Buscar conversas"></label></div>
      <div class="chips" id="filtros"></div>
      <div class="rolagem"><ul class="lista" id="lista"></ul></div>`, 'conversas');

    let conversas = [];
    const desenhar = () => {
      const termo = $('#busca').value.trim().toLowerCase();
      const filtro = estado.filtroConversas;
      const visiveis = conversas.filter((c) =>
        (filtro === 'todas' || (filtro === 'pessoas' ? c.tipo === 'usuario' : c.tipo === 'grupo')) &&
        (!termo || c.nome.toLowerCase().includes(termo) || (c.ultima?.texto || '').toLowerCase().includes(termo)));

      const qtd = { todas: conversas.length, pessoas: conversas.filter((c) => c.tipo === 'usuario').length, grupos: conversas.filter((c) => c.tipo === 'grupo').length };
      $('#filtros').innerHTML = [['todas', 'Todas'], ['pessoas', 'Pessoas'], ['grupos', 'Grupos']]
        .map(([id, r]) => `<button class="chip ${filtro === id ? 'ativo' : ''}" data-filtro="${id}">${r}${filtro === id ? ` <span class="contador">${qtd[id]}</span>` : ''}</button>`).join('');

      if (!conversas.length) {
        $('#lista').innerHTML = `<li class="vazio"><strong>Nenhuma conversa ainda</strong>Envie a primeira mensagem para alguém ou para um grupo.<div><button class="botao auto" data-ir="#/nova">Nova mensagem</button></div></li>`;
        return;
      }
      $('#lista').innerHTML = visiveis.map((c) => {
        const u = c.ultima;
        let previa = '<i>Nenhuma mensagem ainda</i>';
        if (u) {
          const prefixo = u.minha ? 'Você' : (c.tipo === 'grupo' ? u.autor : '');
          previa = (prefixo ? `<b>${esc(prefixo)}:</b> ` : '') + esc(u.texto.replace(/\s+/g, ' '));
        }
        const destino = c.tipo === 'grupo' ? `#/chat/g/${c.chave}` : `#/chat/u/${c.chave}`;
        return `<li><button class="item" data-ir="${destino}">
          ${avatar(c.nome, c.chave, c.tipo === 'grupo' ? 'grupo' : '')}
          <div class="corpo">
            <div class="linha1"><span class="nome">${esc(c.nome)}</span><span class="hora">${horaLista(u?.data)}</span></div>
            <div class="previa">${c.situacao !== 'ativo' ? '<span class="selo vermelho">Desativado</span> ' : ''}${previa}</div>
          </div></button></li>`;
      }).join('') || `<li class="vazio">Nada encontrado para “${esc(termo)}”.</li>`;
    };

    const carregar = async () => { conversas = await api('GET', '/conversas'); desenhar(); };
    $('#busca').addEventListener('input', desenhar);
    $('#filtros').addEventListener('click', (e) => {
      const b = e.target.closest('[data-filtro]');
      if (b) { estado.filtroConversas = b.dataset.filtro; desenhar(); }
    });
    $('#opcoes').addEventListener('click', () => {
      abrirFolha(`
        <h3>Opções</h3>
        <div class="celulas" style="margin:12px 0 0">
          <button class="celula azul" data-ir="#/nova">Nova mensagem</button>
          <button class="celula azul" id="o-grupo">Novo grupo</button>
          <button class="celula azul" id="o-atualizar">Atualizar lista</button>
        </div>`);
      $('#o-grupo').addEventListener('click', folhaNovoGrupo);
      $('#o-atualizar').addEventListener('click', () => { fecharFolha(); carregar(); });
    });
    await carregar();
    repetir(carregar, 8000);
  }

  /* ================================================================
     CHAT: conversa com uma pessoa ou com um grupo
     Requisitos 1.4, 1.5, 1.8 e 1.10
     ================================================================ */
  async function telaChat(tipo, chave) {
    montar(`
      <header class="cabecalho-chat">
        <button class="voltar" data-ir="#/conversas" aria-label="Voltar">${I.voltar}</button>
        <button class="quem" id="quem"></button>
      </header>
      <div class="mensagens" id="mensagens" aria-live="polite"></div>
      <div id="rodape-chat"></div>`, null);

    let dados = null;
    let assinatura = '';
    const url = tipo === 'grupo' ? `/conversas/grupo/${chave}` : `/conversas/usuario/${chave}`;

    const desenharCabecalho = () => {
      if (tipo === 'grupo') {
        const g = dados.grupo;
        $('#quem').innerHTML = `${avatar(g.nome, String(g.id), 'p grupo')}<div style="min-width:0"><div class="nome">${esc(g.nome)}</div><div class="sub">${g.situacao !== 'ativo' ? 'Grupo desativado' : `Grupo · ${g.membros} ${g.membros === 1 ? 'membro' : 'membros'}`}</div></div>`;
      } else {
        const c = dados.contato;
        const sub = c.euMesmo ? 'Mensagens para você mesmo' : c.situacao !== 'ativo' ? 'Conta desativada' : c.amigo ? 'Amigo' : esc(c.email);
        $('#quem').innerHTML = `${avatar(c.nome, c.cpf, 'p')}<div style="min-width:0"><div class="nome">${esc(c.nome)}${c.euMesmo ? ' (você)' : ''}</div><div class="sub">${sub}</div></div>`;
      }
    };

    const desenharMensagens = (rolarParaFim) => {
      const caixa = $('#mensagens');
      const pertoDoFim = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 80;
      const eu = estado.eu.cpf;
      let html = '';
      let diaAnterior = '';
      let anterior = null;
      for (const m of dados.mensagens) {
        const dia = inicioDia(new Date(m.data_envio)).getTime();
        if (dia !== diaAnterior) { html += `<div class="dia">${rotuloDia(m.data_envio)}</div>`; diaAnterior = dia; anterior = null; }
        const minha = m.cpf_remetente === eu;
        const junto = anterior && anterior.cpf_remetente === m.cpf_remetente && (new Date(m.data_envio) - new Date(anterior.data_envio)) < 180000;
        const autor = tipo === 'grupo' && !minha && !junto ? `<span class="autor" style="--c:${corDe(m.cpf_remetente)}">${esc(m.nome_remetente)}</span>` : '';
        html += `<button class="balao ${minha ? 'minha' : 'dele'} ${junto ? 'junto' : ''}" data-id="${m.id}">${autor}${esc(m.texto)}<span class="rodape">${m.data_edicao ? 'editada · ' : ''}${hora(m.data_envio)}</span></button>`;
        anterior = m;
      }
      if (!dados.mensagens.length) {
        html = `<div class="vazio"><strong>${tipo === 'grupo' ? 'Nenhuma mensagem no grupo' : 'Nenhuma mensagem ainda'}</strong>Escreva a primeira mensagem abaixo.</div>`;
      }
      caixa.innerHTML = html;
      if (rolarParaFim || pertoDoFim) caixa.scrollTop = caixa.scrollHeight;
    };

    const desenharRodape = () => {
      const inativo = tipo === 'grupo' ? dados.grupo.situacao !== 'ativo' : dados.contato.situacao !== 'ativo';
      if (inativo) {
        $('#rodape-chat').innerHTML = `<div class="compositor-aviso">${tipo === 'grupo' ? 'Este grupo foi desativado. Não é possível enviar mensagens.' : 'Esta conta foi desativada. Não é possível enviar mensagens.'}</div>`;
        return;
      }
      $('#rodape-chat').innerHTML = `
        <form class="compositor" id="compositor">
          <button type="button" class="mais" id="multi" aria-label="Enviar para vários destinos">${I.soma}</button>
          <textarea id="texto" rows="1" placeholder="Mensagem" aria-label="Mensagem" maxlength="4000"></textarea>
          <button type="submit" class="enviar" id="enviar" aria-label="Enviar" disabled>${I.enviar}</button>
        </form>`;
      const texto = $('#texto');
      texto.addEventListener('input', () => { autoAltura(texto); $('#enviar').disabled = !texto.value.trim(); });
      texto.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#compositor').requestSubmit(); }
      });
      $('#compositor').addEventListener('submit', async (e) => {
        e.preventDefault();
        const valor = texto.value.trim();
        if (!valor) return;
        $('#enviar').disabled = true;
        try {
          await api('POST', '/mensagens', tipo === 'grupo' ? { texto: valor, grupos: [Number(chave)] } : { texto: valor, usuarios: [chave] });
          texto.value = '';
          autoAltura(texto);
          await carregar(true);
        } catch (erro) {
          aviso(erro.message, true);
          $('#enviar').disabled = false;
        }
      });
      // "+": leva o texto para a tela de envio a vários destinos (requisito 1.9).
      $('#multi').addEventListener('click', () => {
        estado.rascunho = {
          usuarios: tipo === 'usuario' ? [chave] : [],
          grupos: tipo === 'grupo' ? [Number(chave)] : [],
          texto: texto.value
        };
        ir('#/nova');
      });
    };

    const carregar = async (rolar = false) => {
      const novos = await api('GET', url);
      const nova = JSON.stringify(novos.mensagens.map((m) => [m.id, m.texto, m.data_edicao]));
      const primeiraVez = !dados;
      dados = novos;
      if (primeiraVez) { desenharCabecalho(); desenharRodape(); }
      if (nova !== assinatura || primeiraVez) { assinatura = nova; desenharMensagens(rolar || primeiraVez); }
    };

    // Toque em uma mensagem: editar (só as minhas) ou excluir da minha caixa (requisito 1.8).
    $('#mensagens').addEventListener('click', (e) => {
      const balao = e.target.closest('.balao');
      if (!balao) return;
      const m = dados.mensagens.find((x) => x.id === Number(balao.dataset.id));
      const minha = m.cpf_remetente === estado.eu.cpf;
      abrirFolha(`
        <h3>Mensagem</h3>
        <p class="descricao">Enviada em ${dataCurta(m.data_envio)} às ${hora(m.data_envio)}${m.data_edicao ? `<br>Editada em ${dataCurta(m.data_edicao)} às ${hora(m.data_edicao)}` : ''}</p>
        <div class="botoes">
          ${minha ? '<button class="botao secundario" id="m-editar">Editar</button>' : ''}
          <button class="botao perigo" id="m-excluir">Excluir para mim</button>
          <button class="botao secundario" id="m-cancelar">Cancelar</button>
        </div>
        <p class="nota">Excluir remove a mensagem só da sua caixa. Ela continua visível para as outras pessoas.</p>`);
      $('#m-cancelar').addEventListener('click', fecharFolha);
      $('#m-excluir').addEventListener('click', async () => {
        try {
          await api('DELETE', `/mensagens/${m.id}`);
          fecharFolha();
          aviso('Mensagem excluída da sua caixa.');
          await carregar();
        } catch (erro) { aviso(erro.message, true); }
      });
      $('#m-editar')?.addEventListener('click', () => {
        abrirFolha(`
          <h3>Editar mensagem</h3>
          <p class="descricao">A data da edição fica registrada.</p>
          <form id="f-editar">
            <label class="campo"><span>Texto</span><textarea id="e-texto" maxlength="4000">${esc(m.texto)}</textarea></label>
            <div class="botoes"><button class="botao" type="submit">Salvar</button><button class="botao secundario" type="button" id="e-cancelar">Cancelar</button></div>
          </form>`);
        $('#e-cancelar').addEventListener('click', fecharFolha);
        $('#f-editar').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          try {
            await api('PUT', `/mensagens/${m.id}`, { texto: $('#e-texto').value });
            fecharFolha();
            aviso('Mensagem editada.');
            await carregar();
          } catch (erro) { aviso(erro.message, true); }
        });
      });
    });

    $('#quem').addEventListener('click', () => {
      if (tipo === 'grupo') ir(`#/grupo/${chave}`);
      else if (!dados.contato.euMesmo) folhaPerfil({ ...dados.contato }, () => carregar());
    });

    try {
      await carregar(true);
    } catch (erro) {
      aviso(erro.message, true);
      return ir('#/conversas');
    }
    repetir(() => carregar(), 4000);
  }

  /* ================================================================
     NOVA MENSAGEM: um texto para vários destinos (requisitos 1.4, 1.5, 1.9 e 1.10)
     ================================================================ */
  async function telaNova() {
    const rascunho = estado.rascunho || { usuarios: [], grupos: [], texto: '' };
    estado.rascunho = null;
    const escolhidos = {
      usuarios: new Set(rascunho.usuarios),
      grupos: new Set(rascunho.grupos.map(Number))
    };
    let aba = rascunho.grupos.length && !rascunho.usuarios.length ? 'grupos' : 'pessoas';

    montar(`
      <div class="topo">
        <button class="link" data-ir="voltar">Cancelar</button>
        <strong style="font-size:17px">Nova mensagem</strong>
        <span style="width:62px"></span>
      </div>
      <div class="para" id="para"></div>
      <div class="busca-linha" style="padding-top:10px"><label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Buscar pessoas ou grupos" aria-label="Buscar destinatários"></label></div>
      <div class="chips" id="abas-nova"></div>
      <div class="rolagem"><ul class="lista" id="opcoes"></ul></div>
      <form class="redigir" id="f-nova">
        <textarea id="n-texto" placeholder="Mensagem" aria-label="Mensagem" maxlength="4000">${esc(rascunho.texto)}</textarea>
        <button class="enviar" type="submit" id="n-enviar" aria-label="Enviar">${I.enviar}</button>
      </form>`, null);

    const [pessoas, grupos] = await Promise.all([api('GET', '/usuarios'), api('GET', '/grupos')]);
    const eu = estado.eu;
    const listaPessoas = [{ cpf: eu.cpf, nome: `${eu.nome} (você)`, email: 'Mensagem para você mesmo' }, ...pessoas];
    const listaGrupos = grupos.filter((g) => g.situacao === 'ativo');
    const nomeDe = (tipo, id) => tipo === 'usuarios'
      ? listaPessoas.find((p) => p.cpf === id)?.nome || formatarCpf(id)
      : listaGrupos.find((g) => g.id === id)?.nome || `Grupo ${id}`;

    const desenhar = () => {
      const fichas = [
        ...[...escolhidos.usuarios].map((id) => ['usuarios', id]),
        ...[...escolhidos.grupos].map((id) => ['grupos', id])
      ];
      $('#para').innerHTML = `<span>Para:</span>${fichas.length
        ? fichas.map(([t, id]) => `<span class="ficha">${esc(nomeDe(t, id))}<button type="button" data-tirar="${t}:${id}" aria-label="Remover">${I.fechar}</button></span>`).join('')
        : '<span class="vazio-para">escolha pessoas e grupos abaixo</span>'}`;
      $('#abas-nova').innerHTML = [['pessoas', 'Pessoas', escolhidos.usuarios.size], ['grupos', 'Grupos', escolhidos.grupos.size]]
        .map(([id, r, n]) => `<button class="chip ${aba === id ? 'ativo' : ''}" data-aba="${id}">${r}${n ? ` <span class="contador">${n}</span>` : ''}</button>`).join('');

      const termo = $('#busca').value.trim().toLowerCase();
      if (aba === 'pessoas') {
        $('#opcoes').innerHTML = listaPessoas
          .filter((p) => !termo || p.nome.toLowerCase().includes(termo) || p.email.toLowerCase().includes(termo))
          .map((p) => `<li><button class="item ${escolhidos.usuarios.has(p.cpf) ? 'selecionado' : ''}" data-escolher="usuarios:${p.cpf}">
            ${avatar(p.nome, p.cpf)}<div class="corpo"><div class="nome">${esc(p.nome)}</div><div class="previa">${esc(p.email)}</div></div>
            <span class="marcador">${I.check}</span></button></li>`).join('') || '<li class="vazio">Ninguém encontrado.</li>';
      } else {
        $('#opcoes').innerHTML = listaGrupos
          .filter((g) => !termo || g.nome.toLowerCase().includes(termo))
          .map((g) => `<li><button class="item ${escolhidos.grupos.has(g.id) ? 'selecionado' : ''}" data-escolher="grupos:${g.id}">
            ${avatar(g.nome, String(g.id), 'grupo')}<div class="corpo"><div class="nome">${esc(g.nome)}</div><div class="previa">${g.membros} ${g.membros === 1 ? 'membro' : 'membros'}</div></div>
            <span class="marcador">${I.check}</span></button></li>`).join('') || '<li class="vazio">Você ainda não participa de nenhum grupo ativo.</li>';
      }
      atualizarBotao();
    };
    const atualizarBotao = () => {
      $('#n-enviar').disabled = !$('#n-texto').value.trim() || !(escolhidos.usuarios.size + escolhidos.grupos.size);
    };

    // Um só tratador para os três trechos clicáveis da tela (fichas, abas e opções).
    const aoClicar = (e) => {
      const escolher = e.target.closest('[data-escolher]');
      const tirar = e.target.closest('[data-tirar]');
      const trocar = e.target.closest('[data-aba]');
      const alvo = escolher || tirar;
      if (alvo) {
        const [tipo, valor] = (alvo.dataset.escolher || alvo.dataset.tirar).split(':');
        const id = tipo === 'grupos' ? Number(valor) : valor;
        if (escolhidos[tipo].has(id)) escolhidos[tipo].delete(id); else escolhidos[tipo].add(id);
        desenhar();
      } else if (trocar) {
        aba = trocar.dataset.aba;
        desenhar();
      }
    };
    ['#para', '#abas-nova', '#opcoes'].forEach((s) => $(s).addEventListener('click', aoClicar));
    $('#busca').addEventListener('input', desenhar);
    const texto = $('#n-texto');
    texto.addEventListener('input', () => { autoAltura(texto, 44); atualizarBotao(); });
    $('#f-nova').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#n-enviar').disabled = true;
      try {
        const r = await api('POST', '/mensagens', {
          texto: texto.value,
          usuarios: [...escolhidos.usuarios],
          grupos: [...escolhidos.grupos]
        });
        aviso(r.destinos > 1 ? `Mensagem enviada para ${r.destinos} destinos.` : 'Mensagem enviada.');
        if (r.destinos === 1) {
          const [u] = escolhidos.usuarios;
          const [g] = escolhidos.grupos;
          ir(u ? `#/chat/u/${u}` : `#/chat/g/${g}`);
        } else {
          ir('#/conversas');
        }
      } catch (erro) {
        aviso(erro.message, true);
        atualizarBotao();
      }
    });
    desenhar();
    autoAltura(texto, 44);
  }

  /* ================================================================
     CONTATOS: encontrar pessoas e adicionar amigos (base da consulta 2.2)
     ================================================================ */
  async function telaContatos() {
    montar(`
      <div class="topo"></div>
      <h1 class="titulo-grande">Encontrar pessoas</h1>
      <div class="busca-linha">
        <label class="busca">${I.lupa}<input id="busca" type="search" placeholder="Nome, e-mail ou CPF" aria-label="Buscar pessoas"><button type="button" class="limpar" id="limpar" aria-label="Limpar busca" hidden>${I.fechar}</button></label>
        <button class="link" id="cancelar" hidden>Cancelar</button>
      </div>
      <div class="chips" id="filtros"></div>
      <div class="rolagem"><ul class="lista" id="lista"></ul></div>`, 'contatos');

    let pessoas = [];
    let espera;
    const desenhar = () => {
      const filtro = estado.filtroContatos;
      const amigos = pessoas.filter((p) => p.amigo).length;
      $('#filtros').innerHTML = `
        <button class="chip ${filtro === 'todos' ? 'ativo' : ''}" data-filtro="todos">Todos${filtro === 'todos' ? ` <span class="contador">${pessoas.length}</span>` : ''}</button>
        <button class="chip ${filtro === 'amigos' ? 'ativo' : ''}" data-filtro="amigos">Amigos${filtro === 'amigos' ? ` <span class="contador">${amigos}</span>` : ''}</button>`;
      const lista = filtro === 'amigos' ? pessoas.filter((p) => p.amigo) : pessoas;
      $('#lista').innerHTML = lista.map((p) => `<li><button class="item" data-cpf="${p.cpf}">
        ${avatar(p.nome, p.cpf)}
        <div class="corpo">
          <div class="nome">${esc(p.nome)}</div>
          <div class="previa">${esc(p.email)}</div>
          <div class="terceira">${I.calendario}Desde ${mesAno(p.data_cadastro)}</div>
        </div>
        <span class="fim">${p.amigo ? '<span class="selo azul">Amigo</span>' : `<span class="botao-pilula" role="button" data-adicionar="${p.cpf}" style="display:inline-grid;place-items:center">Adicionar</span>`}</span>
      </button></li>`).join('') || `<li class="vazio">${filtro === 'amigos' ? 'Você ainda não adicionou amigos.' : 'Ninguém encontrado.'}</li>`;
    };
    const carregar = async () => {
      const termo = $('#busca').value.trim();
      pessoas = await api('GET', `/usuarios?busca=${encodeURIComponent(termo)}`);
      desenhar();
    };

    $('#busca').addEventListener('input', () => {
      const tem = Boolean($('#busca').value);
      $('#limpar').hidden = !tem;
      $('#cancelar').hidden = !tem;
      clearTimeout(espera);
      espera = setTimeout(carregar, 250);
    });
    const limpar = () => { $('#busca').value = ''; $('#limpar').hidden = true; $('#cancelar').hidden = true; carregar(); };
    $('#limpar').addEventListener('click', (e) => { e.preventDefault(); limpar(); });
    $('#cancelar').addEventListener('click', limpar);
    $('#filtros').addEventListener('click', (e) => {
      const b = e.target.closest('[data-filtro]');
      if (b) { estado.filtroContatos = b.dataset.filtro; desenhar(); }
    });
    $('#lista').addEventListener('click', async (e) => {
      const adicionar = e.target.closest('[data-adicionar]');
      if (adicionar) {
        e.stopPropagation();
        try {
          await api('POST', '/usuarios/amizades', { cpf: adicionar.dataset.adicionar });
          aviso('Amigo adicionado.');
          await carregar();
        } catch (erro) { aviso(erro.message, true); }
        return;
      }
      const item = e.target.closest('[data-cpf]');
      if (item) folhaPerfil(pessoas.find((p) => p.cpf === item.dataset.cpf), carregar);
    });
    await carregar();
  }

  // Perfil de uma pessoa, aberto pelos Contatos ou pelo chat.
  function folhaPerfil(p, depois) {
    abrirFolha(`
      <div class="perfil" style="padding-top:0">
        ${avatar(p.nome, p.cpf, 'g')}
        <h2>${esc(p.nome)}</h2>
        <p>${esc(p.email || '')}</p>
        <div class="selos">${p.amigo ? '<span class="selo azul">Amigo</span>' : ''}${p.situacao && p.situacao !== 'ativo' ? '<span class="selo vermelho">Desativado</span>' : ''}</div>
      </div>
      <div class="botoes">
        <button class="botao" id="p-msg">Enviar mensagem</button>
        ${p.amigo ? '' : '<button class="botao secundario" id="p-amigo">Adicionar amigo</button>'}
        <button class="botao secundario" id="p-fechar">Fechar</button>
      </div>`);
    $('#p-fechar').addEventListener('click', fecharFolha);
    $('#p-msg').addEventListener('click', () => ir(`#/chat/u/${p.cpf}`));
    $('#p-amigo')?.addEventListener('click', async () => {
      try {
        await api('POST', '/usuarios/amizades', { cpf: p.cpf });
        fecharFolha();
        aviso('Amigo adicionado.');
        depois?.();
      } catch (erro) { aviso(erro.message, true); }
    });
  }

  /* ================================================================
     GRUPOS (requisitos 1.2, 1.3, 1.6 e 1.7)
     ================================================================ */
  async function telaGrupos() {
    montar(`
      <div class="topo"><span></span><div class="acoes"><button class="icone-botao" id="novo" aria-label="Novo grupo">${I.soma}</button></div></div>
      <h1 class="titulo-grande">Grupos</h1>
      <div class="rolagem"><ul class="lista" id="lista"></ul></div>`, 'grupos');
    $('#novo').addEventListener('click', folhaNovoGrupo);

    const grupos = await api('GET', '/grupos');
    $('#lista').innerHTML = grupos.map((g) => `<li><button class="item" data-ir="#/grupo/${g.id}">
      ${avatar(g.nome, String(g.id), 'grupo')}
      <div class="corpo">
        <div class="linha1"><span class="nome">${esc(g.nome)}</span></div>
        <div class="previa">${g.membros} ${g.membros === 1 ? 'membro' : 'membros'}${g.souCriador ? ' · você criou' : ''}</div>
      </div>
      <span class="fim">${g.situacao !== 'ativo' ? '<span class="selo vermelho">Desativado</span>' : SETA}</span>
    </button></li>`).join('') || `<li class="vazio"><strong>Você não está em nenhum grupo</strong>Crie um grupo e convide pessoas.<div><button class="botao auto" id="criar-vazio">Criar grupo</button></div></li>`;
    $('#criar-vazio')?.addEventListener('click', folhaNovoGrupo);
  }

  // Seleção de pessoas reutilizada em "novo grupo" e "adicionar membro".
  function listaSelecionavel(pessoas, escolhidos, multipla) {
    return pessoas.map((p) => `<li><button type="button" class="item ${escolhidos.has(p.cpf) ? 'selecionado' : ''}" data-pessoa="${p.cpf}">
      ${avatar(p.nome, p.cpf, 'p')}<div class="corpo"><div class="nome">${esc(p.nome)}</div><div class="previa">${esc(p.email)}</div></div>
      ${multipla ? `<span class="marcador">${I.check}</span>` : '<span class="botao-pilula" style="display:inline-grid;place-items:center">Adicionar</span>'}
    </button></li>`).join('') || '<li class="vazio">Ninguém encontrado.</li>';
  }

  async function folhaNovoGrupo() {
    const pessoas = await api('GET', '/usuarios');
    const escolhidos = new Set();
    abrirFolha(`
      <h3>Novo grupo</h3>
      <p class="descricao">Você entra como criador e pode gerenciar os membros.</p>
      <form id="f-grupo">
        <label class="campo"><span>Nome do grupo</span><input id="g-nome" maxlength="80" required></label>
        <div class="busca-linha" style="padding:0 0 6px"><label class="busca">${I.lupa}<input id="g-busca" type="search" placeholder="Buscar pessoas" aria-label="Buscar pessoas"></label></div>
        <ul class="lista" id="g-pessoas"></ul>
        <div class="botoes"><button class="botao" type="submit">Criar grupo</button></div>
      </form>`);
    const desenhar = () => {
      const termo = $('#g-busca').value.trim().toLowerCase();
      $('#g-pessoas').innerHTML = listaSelecionavel(pessoas.filter((p) => !termo || p.nome.toLowerCase().includes(termo)), escolhidos, true);
      $('#f-grupo .botao').textContent = escolhidos.size ? `Criar grupo com ${escolhidos.size + 1} pessoas` : 'Criar grupo';
    };
    $('#g-busca').addEventListener('input', desenhar);
    $('#g-pessoas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pessoa]');
      if (!b) return;
      const cpf = b.dataset.pessoa;
      if (escolhidos.has(cpf)) escolhidos.delete(cpf); else escolhidos.add(cpf);
      desenhar();
    });
    $('#f-grupo').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const r = await api('POST', '/grupos', { nome: $('#g-nome').value, membros: [...escolhidos] });
        fecharFolha();
        aviso('Grupo criado.');
        ir(`#/grupo/${r.id}`);
      } catch (erro) { aviso(erro.message, true); }
    });
    desenhar();
  }

  async function telaGrupo(id) {
    montar(`
      <header class="cabecalho-chat">
        <button class="voltar" data-ir="#/grupos" aria-label="Voltar">${I.voltar}</button>
        <div class="quem"><div class="nome">Grupo</div></div>
      </header>
      <div class="rolagem" id="conteudo"></div>`, null);

    const g = await api('GET', `/grupos/${id}`);
    const ativo = g.situacao === 'ativo';
    const eu = estado.eu.cpf;
    $('#conteudo').innerHTML = `
      <div class="perfil">
        ${avatar(g.nome, String(g.id), 'g grupo')}
        <h2>${esc(g.nome)}</h2>
        <p>Grupo · ${g.membros.length} ${g.membros.length === 1 ? 'membro' : 'membros'}</p>
        <p>Criado por ${esc(g.nome_criador)} em ${dataCurta(g.data_criacao)}</p>
        <div class="selos">${g.souCriador ? '<span class="selo azul">Você é o criador</span>' : ''}${ativo ? '' : '<span class="selo vermelho">Desativado</span>'}</div>
      </div>
      <div class="atalhos">
        ${g.membro ? `<button class="atalho" data-ir="#/chat/g/${g.id}">${I.balao}Conversar</button>` : ''}
        ${g.souCriador && ativo ? `<button class="atalho" id="a-add">${I.adicionar}Adicionar</button><button class="atalho" id="a-renomear">${I.lapis}Renomear</button>` : ''}
        ${g.membro && ativo ? `<button class="atalho perigo" id="a-denunciar">${I.bandeira}Denunciar</button>` : ''}
      </div>
      <div class="secao-titulo">Membros</div>
      <ul class="lista">${g.membros.map((m) => `<li><div class="item">
        ${avatar(m.nome, m.cpf)}
        <div class="corpo"><div class="nome">${esc(m.nome)}${m.cpf === eu ? ' (você)' : ''}</div><div class="previa">Desde ${dataCurta(m.data_entrada)}</div></div>
        <span class="fim">${m.cpf === g.cpf_criador ? '<span class="selo cinza">Criador</span>'
          : g.souCriador && ativo ? `<button class="botao-pilula perigo" data-remover="${m.cpf}">Remover</button>` : ''}</span>
      </div></li>`).join('')}</ul>`;

    $('#conteudo').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-remover]');
      if (!b) return;
      const m = g.membros.find((x) => x.cpf === b.dataset.remover);
      if (!(await confirmar(`Remover ${m.nome}?`, 'A pessoa deixa de ver as mensagens do grupo.', 'Remover'))) return;
      try {
        await api('DELETE', `/grupos/${g.id}/membros/${m.cpf}`);
        aviso('Membro removido.');
        telaGrupo(id);
      } catch (erro) { aviso(erro.message, true); }
    });

    $('#a-add')?.addEventListener('click', async () => {
      const pessoas = (await api('GET', '/usuarios')).filter((p) => !g.membros.some((m) => m.cpf === p.cpf));
      abrirFolha(`
        <h3>Adicionar membro</h3>
        <div class="busca-linha" style="padding:8px 0 6px"><label class="busca">${I.lupa}<input id="m-busca" type="search" placeholder="Buscar pessoas" aria-label="Buscar pessoas"></label></div>
        <ul class="lista" id="m-pessoas"></ul>`);
      const desenhar = () => {
        const termo = $('#m-busca').value.trim().toLowerCase();
        $('#m-pessoas').innerHTML = listaSelecionavel(pessoas.filter((p) => !termo || p.nome.toLowerCase().includes(termo)), new Set(), false);
      };
      $('#m-busca').addEventListener('input', desenhar);
      $('#m-pessoas').addEventListener('click', async (ev) => {
        const item = ev.target.closest('[data-pessoa]');
        if (!item) return;
        try {
          await api('POST', `/grupos/${g.id}/membros`, { cpf: item.dataset.pessoa });
          fecharFolha();
          aviso('Membro adicionado.');
          telaGrupo(id);
        } catch (erro) { aviso(erro.message, true); }
      });
      desenhar();
    });

    $('#a-renomear')?.addEventListener('click', () => {
      abrirFolha(`
        <h3>Renomear grupo</h3>
        <form id="f-renomear">
          <label class="campo"><span>Nome</span><input id="r-nome" maxlength="80" value="${esc(g.nome)}" required></label>
          <div class="botoes"><button class="botao" type="submit">Salvar</button></div>
        </form>`);
      $('#f-renomear').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api('PUT', `/grupos/${g.id}`, { nome: $('#r-nome').value });
          fecharFolha();
          aviso('Grupo renomeado.');
          telaGrupo(id);
        } catch (erro) { aviso(erro.message, true); }
      });
    });

    // Denúncia com motivos padronizados: facilita a consulta 2.5 (motivos mais comuns).
    $('#a-denunciar')?.addEventListener('click', () => {
      const outros = g.membros.filter((m) => m.cpf !== eu);
      if (!outros.length) return aviso('Não há outros membros para denunciar.', true);
      abrirFolha(`
        <h3>Denunciar membro</h3>
        <p class="descricao">A denúncia fica registrada para os administradores.</p>
        <form id="f-denuncia">
          <label class="campo"><span>Quem</span><select id="d-cpf">${outros.map((m) => `<option value="${m.cpf}">${esc(m.nome)}</option>`).join('')}</select></label>
          <label class="campo"><span>Motivo</span><select id="d-motivo">
            <option>Spam</option><option>Ofensa ou assédio</option><option>Conteúdo impróprio</option><option>Perfil falso</option><option>Desinformação</option><option value="outro">Outro</option>
          </select></label>
          <label class="campo" id="d-outro-campo" hidden><span>Descreva o motivo</span><input id="d-outro" maxlength="100"></label>
          <div class="botoes"><button class="botao perigo" type="submit">Enviar denúncia</button></div>
        </form>`);
      $('#d-motivo').addEventListener('change', () => { $('#d-outro-campo').hidden = $('#d-motivo').value !== 'outro'; });
      $('#f-denuncia').addEventListener('submit', async (e) => {
        e.preventDefault();
        const motivo = $('#d-motivo').value === 'outro' ? $('#d-outro').value : $('#d-motivo').value;
        try {
          await api('POST', `/grupos/${g.id}/denuncias`, { cpf: $('#d-cpf').value, motivo });
          fecharFolha();
          aviso('Denúncia registrada.');
        } catch (erro) { aviso(erro.message, true); }
      });
    });
  }

  /* ================================================================
     AJUSTES: dados da própria conta (requisito 1.7)
     ================================================================ */
  function telaAjustes() {
    const eu = estado.eu;
    montar(`
      <div class="topo"></div>
      <h1 class="titulo-grande">Ajustes</h1>
      <div class="rolagem">
        <div class="perfil">
          ${avatar(eu.nome, eu.cpf, 'g')}
          <h2>${esc(eu.nome)}</h2>
          <p>${esc(eu.email)}</p>
          <p>CPF ${formatarCpf(eu.cpf)}</p>
          <div class="selos">${eu.admin ? `<span class="selo azul">Administrador${eu.cargo ? ' · ' + esc(eu.cargo) : ''}</span>` : ''}<span class="selo cinza">Desde ${dataCurta(eu.data_cadastro)}</span></div>
        </div>
        <div class="celulas">
          <button class="celula" id="c-perfil">Editar nome e e-mail ${SETA}</button>
          <button class="celula" id="c-senha">Alterar senha ${SETA}</button>
        </div>
        <div class="celulas">
          <button class="celula perigo" id="c-sair">Sair</button>
        </div>
        <p class="nota" style="margin-bottom:24px">ChatCPF · uma conta por pessoa</p>
      </div>`, 'ajustes');

    const salvar = async (corpo) => {
      estado.eu = await api('PUT', '/eu', { nome: estado.eu.nome, email: estado.eu.email, ...corpo });
      fecharFolha();
      aviso('Dados atualizados.');
      telaAjustes();
    };

    $('#c-perfil').addEventListener('click', () => {
      abrirFolha(`
        <h3>Editar perfil</h3>
        <form id="f-perfil">
          <label class="campo"><span>Nome</span><input id="p-nome" maxlength="100" value="${esc(eu.nome)}" required></label>
          <label class="campo"><span>E-mail</span><input id="p-email" type="email" maxlength="120" value="${esc(eu.email)}" required></label>
          <div class="botoes"><button class="botao" type="submit">Salvar</button></div>
        </form>`);
      $('#f-perfil').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await salvar({ nome: $('#p-nome').value, email: $('#p-email').value }); } catch (erro) { aviso(erro.message, true); }
      });
    });
    $('#c-senha').addEventListener('click', () => {
      abrirFolha(`
        <h3>Alterar senha</h3>
        <form id="f-senha">
          <label class="campo"><span>Senha atual</span><input id="s-atual" type="password" autocomplete="current-password" required></label>
          <label class="campo"><span>Nova senha</span><input id="s-nova" type="password" autocomplete="new-password" placeholder="Pelo menos 6 caracteres" required></label>
          <div class="botoes"><button class="botao" type="submit">Alterar senha</button></div>
        </form>`);
      $('#f-senha').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await salvar({ senhaAtual: $('#s-atual').value, novaSenha: $('#s-nova').value }); } catch (erro) { aviso(erro.message, true); }
      });
    });
    $('#c-sair').addEventListener('click', async () => {
      await api('POST', '/logout').catch(() => {});
      estado.eu = null;
      ir('#/entrar');
    });
  }

  /* ================================================================
     ADMINISTRAÇÃO (requisitos 1.1, 1.11, 1.12 e consultas 2.1 a 2.9)
     ================================================================ */
  async function telaAdmin() {
    montar(`
      <div class="topo"></div>
      <h1 class="titulo-grande">Administração</h1>
      <div style="padding:0 16px 10px"><div class="segmentos" id="seg" style="margin:0"></div></div>
      <div class="rolagem" id="conteudo"></div>`, 'admin');

    const desenharSegmentos = () => {
      $('#seg').innerHTML = [['usuarios', 'Usuários'], ['grupos', 'Grupos'], ['relatorios', 'Relatórios']]
        .map(([id, r]) => `<button class="${estado.adminAba === id ? 'ativo' : ''}" data-seg="${id}">${r}</button>`).join('');
    };
    $('#seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-seg]');
      if (!b) return;
      estado.adminAba = b.dataset.seg;
      desenharSegmentos();
      abrir();
    });
    const abrir = () => ({ usuarios: adminUsuarios, grupos: adminGrupos, relatorios: adminRelatorios })[estado.adminAba]();
    desenharSegmentos();
    await abrir();
  }

  const interruptor = (marcado, dados, desabilitado = false) =>
    `<span class="interruptor"><input type="checkbox" ${marcado ? 'checked' : ''} ${desabilitado ? 'disabled' : ''} ${dados} aria-label="Ativo"><span></span></span>`;

  async function adminUsuarios() {
    const c = $('#conteudo');
    c.innerHTML = `<div class="busca-linha"><label class="busca">${I.lupa}<input id="a-busca" type="search" placeholder="Buscar usuários" aria-label="Buscar usuários"></label></div><ul class="lista" id="a-lista"></ul>`;
    let usuarios = [];
    const desenhar = () => {
      const termo = $('#a-busca').value.trim().toLowerCase();
      $('#a-lista').innerHTML = usuarios
        .filter((u) => !termo || u.nome.toLowerCase().includes(termo) || u.email.includes(termo) || u.cpf.includes(termo.replace(/\D/g, '') || '#'))
        .map((u) => `<li><div class="item">
          <button class="corpo" data-detalhe="${u.cpf}" style="display:flex;gap:12px;align-items:center;text-align:left">
            ${avatar(u.nome, u.cpf)}
            <span style="min-width:0;display:block">
              <span class="nome" style="display:block">${esc(u.nome)} ${u.admin ? '<span class="selo azul">Admin</span>' : ''}</span>
              <span class="previa" style="display:block">${formatarCpf(u.cpf)} · ${esc(u.email)}</span>
            </span>
          </button>
          ${interruptor(u.situacao === 'ativo', `data-usuario="${u.cpf}"`, u.cpf === estado.eu.cpf)}
        </div></li>`).join('');
    };
    const carregar = async () => { usuarios = await api('GET', '/admin/usuarios'); desenhar(); };
    $('#a-busca').addEventListener('input', desenhar);
    c.onchange = async (e) => {
      const caixa = e.target.closest('[data-usuario]');
      if (!caixa) return;
      const situacao = caixa.checked ? 'ativo' : 'desativado';
      try {
        await api('PUT', `/admin/usuarios/${caixa.dataset.usuario}/situacao`, { situacao });
        aviso(situacao === 'ativo' ? 'Conta reativada.' : 'Conta desativada.');
        await carregar();
      } catch (erro) { caixa.checked = !caixa.checked; aviso(erro.message, true); }
    };
    c.onclick = (e) => {
      const b = e.target.closest('[data-detalhe]');
      if (!b) return;
      const u = usuarios.find((x) => x.cpf === b.dataset.detalhe);
      abrirFolha(`
        <div class="perfil" style="padding-top:0">
          ${avatar(u.nome, u.cpf, 'g')}
          <h2>${esc(u.nome)}</h2>
          <p>${esc(u.email)}</p>
          <p>CPF ${formatarCpf(u.cpf)} · desde ${dataCurta(u.data_cadastro)}</p>
          <div class="selos">${u.admin ? `<span class="selo azul">Administrador${u.cargo ? ' · ' + esc(u.cargo) : ''}</span>` : ''}<span class="selo ${u.situacao === 'ativo' ? 'verde' : 'vermelho'}">${u.situacao === 'ativo' ? 'Ativo' : 'Desativado'}</span></div>
        </div>
        ${u.admin ? '<div class="botoes"><button class="botao secundario" id="u-fechar">Fechar</button></div>' : `
        <form id="f-admin">
          <label class="campo"><span>Cargo (opcional)</span><input id="u-cargo" maxlength="60" placeholder="Ex.: Moderador"></label>
          <div class="botoes"><button class="botao" type="submit">Tornar administrador</button></div>
        </form>`}`);
      $('#u-fechar')?.addEventListener('click', fecharFolha);
      $('#f-admin')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await api('POST', '/admin/administradores', { cpf: u.cpf, cargo: $('#u-cargo').value });
          fecharFolha();
          aviso(`${u.nome} agora é administrador.`);
          await carregar();
        } catch (erro) { aviso(erro.message, true); }
      });
    };
    await carregar();
  }

  async function adminGrupos() {
    const c = $('#conteudo');
    const grupos = await api('GET', '/admin/grupos');
    c.innerHTML = `<ul class="lista">${grupos.map((g) => `<li><div class="item">
      ${avatar(g.nome, String(g.id), 'grupo')}
      <div class="corpo"><div class="nome">${esc(g.nome)}</div><div class="previa">${g.membros} ${g.membros === 1 ? 'membro' : 'membros'} · criado por ${esc(g.nome_criador)}</div></div>
      ${interruptor(g.situacao === 'ativo', `data-grupo="${g.id}"`)}
    </div></li>`).join('') || '<li class="vazio">Nenhum grupo criado.</li>'}</ul>`;
    c.onchange = async (e) => {
      const caixa = e.target.closest('[data-grupo]');
      if (!caixa) return;
      const situacao = caixa.checked ? 'ativo' : 'desativado';
      try {
        await api('PUT', `/admin/grupos/${caixa.dataset.grupo}/situacao`, { situacao });
        aviso(situacao === 'ativo' ? 'Grupo reativado.' : 'Grupo desativado.');
      } catch (erro) { caixa.checked = !caixa.checked; aviso(erro.message, true); }
    };
  }

  async function adminRelatorios() {
    const c = $('#conteudo');
    const relatorios = await api('GET', '/relatorios');
    c.innerHTML = `
      <ul class="lista">${relatorios.map((r) => `<li><button class="item" data-rel="${r.codigo}">
        <span class="avatar p grupo" style="--c:${r.disponivel ? 'var(--azul)' : '#b5b5bb'};font-size:13px">${r.codigo}</span>
        <div class="corpo"><div class="nome" style="white-space:normal;font-size:15px">${esc(r.titulo)}</div></div>
        <span class="fim"><span class="selo ${r.disponivel ? 'verde' : 'cinza'}">${r.disponivel ? 'Pronta' : 'Pendente'}</span></span>
      </button></li>`).join('')}
        <li><div class="item" style="cursor:default">
          <span class="avatar p grupo" style="--c:#b5b5bb;font-size:13px">2.8</span>
          <div class="corpo"><div class="nome" style="white-space:normal;font-size:15px">Exclusão automática das mensagens removidas por todos</div><div class="previa" style="white-space:normal">Feita pelo evento do banco, sem tela própria.</div></div>
        </div></li>
      </ul>
      <p class="nota" style="padding:0 20px 24px">As consultas são lidas de sql/03_consultas.sql. Ao salvar o arquivo, a mudança já vale aqui.</p>`;
    c.onclick = async (e) => {
      const b = e.target.closest('[data-rel]');
      if (!b) return;
      folhaRelatorio(relatorios.find((r) => r.codigo === b.dataset.rel));
    };
  }

  async function folhaRelatorio(r) {
    if (!r.disponivel) {
      abrirFolha(`
        <h3>Consulta ${r.codigo}</h3>
        <p class="descricao">${esc(r.titulo)}</p>
        <p class="nota" style="font-size:14px">Esta consulta ainda não foi escrita. Escreva o SELECT em <b>sql/03_consultas.sql</b>, logo abaixo da linha <b>-- @consulta ${r.codigo}</b>.</p>
        <div class="botoes"><button class="botao secundario" id="r-fechar">Fechar</button></div>`);
      $('#r-fechar').addEventListener('click', fecharFolha);
      return;
    }
    let usuarios = [];
    if (r.parametros.includes('cpf')) usuarios = await api('GET', '/admin/usuarios');
    const hoje = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const campos = r.parametros.map((p) => {
      if (p === 'cpf') return `<label class="campo"><span>Usuário</span><select data-param="cpf">${usuarios.map((u) => `<option value="${u.cpf}">${esc(u.nome)}</option>`).join('')}</select></label>`;
      if (p === 'inicio') return `<label class="campo"><span>De</span><input type="date" data-param="inicio" value="${iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, hoje.getDate()))}"></label>`;
      if (p === 'fim') return `<label class="campo"><span>Até</span><input type="date" data-param="fim" value="${iso(hoje)}"></label>`;
      return `<label class="campo"><span>${esc(p)}</span><input data-param="${esc(p)}"></label>`;
    }).join('');
    abrirFolha(`
      <h3>Consulta ${r.codigo}</h3>
      <p class="descricao">${esc(r.titulo)}</p>
      ${campos ? `<form id="r-form">${campos}<div class="botoes"><button class="botao" type="submit">Executar</button></div></form>` : ''}
      <div id="r-resultado" style="margin-top:12px"></div>
      <div class="botoes"><button class="botao secundario" type="button" id="r-fechar">Fechar</button></div>`);
    $('#r-fechar').addEventListener('click', fecharFolha);

    const executar = async () => {
      const params = new URLSearchParams();
      $$('[data-param]', folhaEl).forEach((el) => params.set(el.dataset.param, el.value));
      const caixa = $('#r-resultado');
      caixa.innerHTML = '<p class="nota">Executando…</p>';
      try {
        const res = await api('GET', `/relatorios/${r.codigo}?${params}`);
        const formatar = (v) => {
          if (v === null) return '<span style="color:var(--secundario)">vazio</span>';
          if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
          return esc(v);
        };
        caixa.innerHTML = res.linhas.length
          ? `<div class="tabela-caixa"><table><thead><tr>${res.colunas.map((n) => `<th>${esc(n)}</th>`).join('')}</tr></thead>
             <tbody>${res.linhas.map((l) => `<tr>${l.map((v) => `<td>${formatar(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
             <p class="nota">${res.linhas.length} ${res.linhas.length === 1 ? 'linha' : 'linhas'}</p>`
          : '<p class="nota" style="font-size:14px">A consulta não retornou nenhuma linha.</p>';
      } catch (erro) {
        caixa.innerHTML = `<p class="erro-form">${esc(erro.message)}</p>`;
      }
    };
    $('#r-form')?.addEventListener('submit', (e) => { e.preventDefault(); executar(); });
    if (!campos) executar();
  }

  /* ---------------- Início ---------------- */
  const relogio = $('#relogio');
  const atualizarRelogio = () => { relogio.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  atualizarRelogio();
  setInterval(atualizarRelogio, 30000);

  rotear();
})();
