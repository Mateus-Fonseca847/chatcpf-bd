/*
  Tratamento de erros.

  Regra do projeto: "o banco garante, o programa avisa".
  O banco recusa dados inválidos com um código de erro; aqui esse código vira
  uma mensagem que a pessoa entende.
*/

// Erro criado pelo próprio programa, com o código HTTP que deve ser devolvido.
export class ErroApp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// Traduz os códigos de erro do MySQL usados no projeto.
function traduzirErroMysql(erro) {
  const texto = erro.sqlMessage || '';
  switch (erro.errno) {
    case 1062: // Chave primária ou UNIQUE repetida
      if (texto.includes('usuario.email') || texto.includes("'email'")) return [409, 'Este e-mail já está cadastrado.'];
      if (texto.includes('usuario.PRIMARY')) return [409, 'Este CPF já está cadastrado.'];
      if (texto.includes('participacao')) return [409, 'Este usuário já faz parte do grupo.'];
      if (texto.includes('amizade')) return [409, 'Vocês já são amigos.'];
      if (texto.includes('administrador')) return [409, 'Este usuário já é administrador.'];
      return [409, 'Este registro já existe.'];
    case 1452: // Chave estrangeira apontando para algo que não existe
      return [404, 'Usuário, grupo ou mensagem não encontrado.'];
    case 1451: // Tentativa de apagar algo que ainda tem registros ligados
      return [409, 'Não é possível apagar: há registros ligados a este item.'];
    case 3819: // CHECK violado
      if (texto.includes('chk_usuario_cpf')) return [400, 'CPF inválido: use exatamente 11 números.'];
      if (texto.includes('chk_amizade')) return [400, 'Você não pode ser amigo de si mesmo.'];
      if (texto.includes('chk_denuncia')) return [400, 'Você não pode denunciar a si mesmo.'];
      if (texto.includes('chk_entrega')) return [400, 'Cada envio precisa ir para um usuário ou para um grupo.'];
      if (texto.includes('situacao')) return [400, 'Situação inválida.'];
      return [400, 'Dado recusado por uma regra do banco.'];
    case 1644: // SIGNAL disparado por um gatilho: a mensagem é a escrita no próprio gatilho
      return [400, texto || 'Operação recusada pelo banco.'];
    case 1213: // Deadlock: duas operações simultâneas se bloquearam
      return [409, 'Outra operação parecida aconteceu ao mesmo tempo. Tente de novo.'];
    case 1406: // Texto maior que o tamanho da coluna
      return [400, 'Algum campo está maior que o permitido.'];
    case 1048: // NOT NULL violado
      return [400, 'Preencha todos os campos obrigatórios.'];
    default:
      return null;
  }
}

// Middleware do Express que recebe qualquer erro lançado nas rotas.
export function tratadorDeErros(erro, req, res, _next) {
  if (erro instanceof ErroApp) {
    return res.status(erro.status).json({ erro: erro.message });
  }
  if (erro.errno) {
    const traduzido = traduzirErroMysql(erro);
    if (traduzido) {
      return res.status(traduzido[0]).json({ erro: traduzido[1], codigo: erro.errno });
    }
  }
  if (erro.code === 'ECONNREFUSED' || erro.code === 'ER_ACCESS_DENIED_ERROR' || erro.code === 'ER_BAD_DB_ERROR') {
    console.error('Falha ao conectar ao MySQL:', erro.message);
    return res.status(503).json({ erro: 'Sem conexão com o banco. Confira se o MySQL está rodando e o arquivo .env.' });
  }
  console.error(erro);
  res.status(500).json({ erro: 'Erro inesperado no servidor.' });
}
