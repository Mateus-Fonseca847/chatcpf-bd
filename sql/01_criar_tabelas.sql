/*
TRABALHO BANCO DE DADOS 26/2
Mateus de Souza Fonseca

Objetivo desse arquivo:
Criar o banco chatcpf e todas as tabelas do sistema de mensagens, com as chaves primárias e estrangeiras que garantem a integridade dos dados.

Como executar:
mysql -u root -p --commands -e "source sql/01_criar_tabelas.sql"

DECISÕES DE MODELAGEM:

- CPF como chave primária do usuário. O CPF garante uma única conta por pessoa, objetivo central do sistema. É guardado como CHAR(11) porque um CPF pode começar com zero e se fosse um INT, esse zero sumiria.

- E-mail como UNIQUE. Evita problemas básicos de cadastro e contas paralelas de um mesmo usuario.

- Administrador como papel de um usuário, é um usuário comum com uma linha a mais na tabela administrador, ligadas pelo mesmo CPF.

- Nada é apagado, pra preservar mensagens e denúncias antigas, apenas desativado.

- Mensagem e entrega estão separadas. O texto da mensagem fica guardado uma única vez na tabela mensagem. Cada destino vira uma linha em entrega, o que permite enviar a mesma mensagem para vários grupos sem ter que escrever varias vezes o mesmo texto. Cada entrega aponta para um usuário OU para um grupo, por isso cpf_destinatario e id_grupo aceitam NULL.

- Data de edição opcional. data_edicao fica NULL até a primeira edioção.

- Exclusão individual de mensagens. Excluir a linha da mensagem não é o certo, porque apagaria para todos. Em vez disso,  escolhi que cada exclusão fosse registrada em mensagem_excluida, e a mensagem some apenas da caixa de quem excluiu.

- ON DELETE CASCADE apenas nas ligações com mensagem. Quando todos os envolvidos excluírem uma mensagem, ela é apagada de vez. O CASCADE em entrega e mensagem_excluida faz as linhas ligadas a ela sumirem junto.

- Dois papéis para o mesmo usuário (amizade e denuncia). Na amizade, um usuário solicita e o outro é adicionado. Na denúncia, um usuário denuncia e o outro é denunciado. Por isso essas tabelas têm duas chaves estrangeiras apontando para usuario.
*/

-- Remove o banco de dados antigo pro script sempre partir do 0
DROP DATABASE IF EXISTS chatcpf;

-- Cria o banco
CREATE DATABASE chatcpf
  -- permite guardar caracteres acentuados e emojis, relevante para um app de mensagem
  CHARACTER SET utf8mb4
  -- Serve para comparar e ordenar textos, faz "Ana" e "ana" serem iguais na busca
  COLLATE utf8mb4_unicode_ci;

-- Passa a trabalhar dentro do nosso banco.
USE chatcpf;

-- Usuários no sistema (requisito 1.1).
CREATE TABLE usuario (
  cpf CHAR(11) PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  -- Senha guardada como hash, nunca o texto original.
  -- O hash é gerado pelo programa e tem o formato salt:hash, por isso cabe em 255 caracteres.
  senha_hash VARCHAR(255) NOT NULL,
  data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  situacao VARCHAR(10) NOT NULL DEFAULT 'ativo',
  -- Define que o CPF tem exatamente 11 NUMEROS, sem letras, simbolos ou pontuaçoes.
  CONSTRAINT chk_usuario_cpf 
    CHECK (cpf REGEXP '^[0-9]{11}$'),
  -- A situação só aceita os dois valores previstos (requisito 1.12).
  CONSTRAINT chk_usuario_situacao 
    CHECK (situacao IN ('ativo', 'desativado'))

);

-- Administradores do sistema (requisito 1.1).
CREATE TABLE administrador (
  cpf_administrador CHAR(11) PRIMARY KEY,
  cargo VARCHAR(60),
  CONSTRAINT fk_administrador_usuario
    FOREIGN KEY (cpf_administrador) REFERENCES usuario(cpf)
);

-- Grupos de conversa (requisito 1.2).
CREATE TABLE grupo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  cpf_criador CHAR(11) NOT NULL,
  data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Todo grupo nasce ativo. O administrador pode desativá-lo depois, requisito (1.12).
  situacao VARCHAR(10) NOT NULL DEFAULT 'ativo',
  -- Garante que o criador é um usuário de verdade, requisito (1.7).
  CONSTRAINT fk_grupo_criador
    FOREIGN KEY (cpf_criador) REFERENCES usuario(cpf),
   -- A situação só aceita os dois valores previstos (requisito 1.12).
  CONSTRAINT chk_grupo_situacao 
    CHECK (situacao IN ('ativo', 'desativado'))
);

-- Usuários incluídos em grupos (requisito 1.3).
CREATE TABLE participacao (
  id_grupo INT NOT NULL,
  cpf_usuario CHAR(11) NOT NULL,
  data_entrada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_grupo, cpf_usuario),
  CONSTRAINT fk_participacao_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupo(id),
  CONSTRAINT fk_participacao_usuario
    FOREIGN KEY (cpf_usuario) REFERENCES usuario(cpf)
);

-- Mensagens enviadas pelos usuários (requisitos 1.4 e 1.5).
CREATE TABLE mensagem (
  id INT AUTO_INCREMENT PRIMARY KEY,
  texto TEXT NOT NULL,
  data_envio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  data_edicao DATETIME DEFAULT NULL,
  cpf_remetente CHAR(11) NOT NULL,
  CONSTRAINT fk_mensagem_remetente
    FOREIGN KEY (cpf_remetente) REFERENCES usuario(cpf)
);

-- Destinos de cada mensagem, que podem ser vários usuários ou grupos (requisito 1.9).
CREATE TABLE entrega (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_mensagem INT NOT NULL,
  cpf_destinatario CHAR(11),
  id_grupo INT,
  CONSTRAINT fk_entrega_mensagem
    FOREIGN KEY (id_mensagem) REFERENCES mensagem(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_entrega_destinatario
    FOREIGN KEY (cpf_destinatario) REFERENCES usuario(cpf),
  CONSTRAINT fk_entrega_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupo(id),
  -- Esse OR define que cada entrega vai para um usuário OU para um grupo, nunca os dois e nunca nenhum.
  CONSTRAINT chk_entrega_destino CHECK (
    (cpf_destinatario IS NOT NULL AND id_grupo IS NULL)
    OR
    (cpf_destinatario IS NULL AND id_grupo IS NOT NULL)
  )
);

-- Mensagens que cada usuário excluiu da própria caixa (requisito 1.8).
CREATE TABLE mensagem_excluida (
  id_mensagem INT NOT NULL,
  cpf_usuario CHAR(11) NOT NULL,
  data_exclusao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_mensagem, cpf_usuario),
  CONSTRAINT fk_excluida_mensagem
    FOREIGN KEY (id_mensagem) REFERENCES mensagem(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_excluida_usuario
    FOREIGN KEY (cpf_usuario) REFERENCES usuario(cpf)
);

-- Amizades entre usuários (consulta 2.2).
CREATE TABLE amizade (
  cpf_solicitante CHAR(11) NOT NULL,
  cpf_solicitado CHAR(11) NOT NULL,
  data_amizade DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cpf_solicitante, cpf_solicitado),
  CONSTRAINT fk_amizade_solicitante
    FOREIGN KEY (cpf_solicitante) REFERENCES usuario(cpf),
  CONSTRAINT fk_amizade_solicitado
    FOREIGN KEY (cpf_solicitado) REFERENCES usuario(cpf),
  -- Não deixa ninguem ser amigo de si mesmo.
  CONSTRAINT chk_amizade_diferentes 
    CHECK (cpf_solicitante <> cpf_solicitado)
);

-- Denúncias feitas nos grupos (requisito 1.6).
CREATE TABLE denuncia (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cpf_denunciante CHAR(11) NOT NULL,
  cpf_denunciado CHAR(11) NOT NULL,
  id_grupo INT NOT NULL,
  motivo VARCHAR(100) NOT NULL,
  data_denuncia DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_denuncia_denunciante
    FOREIGN KEY (cpf_denunciante) REFERENCES usuario(cpf),
  CONSTRAINT fk_denuncia_denunciado
    FOREIGN KEY (cpf_denunciado) REFERENCES usuario(cpf),
  CONSTRAINT fk_denuncia_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupo(id),
  -- Ninguém denuncia a si mesmo.
  CONSTRAINT chk_denuncia_diferentes 
    CHECK (cpf_denunciante <> cpf_denunciado)
);