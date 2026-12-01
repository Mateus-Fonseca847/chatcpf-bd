# ChatCPF

Aplicativo de mensagens instantâneas em que cada pessoa tem apenas uma conta, identificada pelo CPF.

Projeto individual da disciplina de Banco de Dados, desenvolvido com o SGBD (Sistema Gerenciador de Banco de Dados) MySQL e uma interface web em Node.js.

> **Status:** em desenvolvimento. A modelagem, as tabelas com CHECKs e a interface estão prontas. Faltam os gatilhos, o evento do item 2.8, os dados de teste e as consultas 2.1 a 2.9.

![Telas do ChatCPF](docs/interface-conversas.png)

## Sumário

- [Motivação](#motivação)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Modelo de dados](#modelo-de-dados)
- [Decisões de modelagem](#decisões-de-modelagem)
- [Regras de negócio](#regras-de-negócio)
- [Decisões das consultas](#decisões-das-consultas)
- [Funcionalidades](#funcionalidades)
- [Consultas](#consultas)
- [Interface](#interface)
- [Como executar](#como-executar)
- [Editor de diagrama](#editor-de-diagrama)
- [Glossário](#glossário)
- [Declaração de uso de IA](#declaração-de-uso-de-ia)
- [Autor](#autor)

## Motivação

Contas falsas e perfis duplicados facilitam a desinformação em plataformas de mensagens. A proposta do ChatCPF é usar o CPF como identificador único de cada usuário. Assim, cada pessoa só consegue ter uma conta, o que reduz perfis falsos e torna as interações rastreáveis.

## Tecnologias

| Item | Uso |
|---|---|
| MySQL 9.7 | Armazenamento dos dados, regras de integridade e consultas |
| Node.js 20.6 ou mais novo | Servidor que liga a interface ao banco |
| Express | Biblioteca que organiza as rotas da API (os endereços que a interface chama) |
| mysql2 | Biblioteca de conexão do Node com o MySQL |
| express-session | Guarda quem está logado |
| HTML, CSS e JavaScript | Interface do aplicativo e editor visual do diagrama |

## Estrutura do repositório

```
chatcpf-bd/
  README.md                   documentação do projeto
  package.json                dependências e comandos do programa
  .env.example                modelo do arquivo de configuração (copiar para .env)
  .gitignore                  arquivos que o Git deve ignorar, como senhas e node_modules
  diagrama/                   editor visual do diagrama (abrir index.html)
  docs/                       imagens do diagrama e capturas de tela
  sql/
    01_criar_tabelas.sql      criação do banco, das tabelas e das restrições
    02_dados_teste.sql        dados fictícios para testes
    03_consultas.sql          consultas 2.1 a 2.9, lidas pela tela de Relatórios
  src/
    servidor.js               ponto de partida do programa
    bd.js                     conexão com o MySQL e transações
    senha.js                  geração e conferência do hash das senhas
    sessao.js                 controle de login e de administrador
    erros.js                  tradução dos erros do MySQL em mensagens
    validacao.js              validações feitas antes de chegar ao banco
    consultas.js              leitura do 03_consultas.sql
    rotas/                    rotas da API, uma por assunto
    scripts/                  comandos auxiliares (hash de senha e primeiro administrador)
    public/                   interface: index.html, estilo.css e app.js
```

Os scripts SQL são numerados para deixar clara a ordem de execução.

## Modelo de dados

![Diagrama entidade relacionamento do ChatCPF](docs/diagrama-der.png)

Como ler o diagrama:

- Cada caixa é uma **entidade**, que vira uma tabela no banco.
- **PK** marca a chave primária e **FK** marca a chave estrangeira. As duas estão explicadas no [Glossário](#glossário).
- O número junto de uma entidade indica quantas linhas dela se ligam a **uma** linha da entidade na outra ponta. Por exemplo, na ligação "envia", o `1` junto de Usuário e o `N` junto de Mensagem significam que cada mensagem tem um remetente e cada usuário envia várias mensagens.
- Cada FK corresponde a exatamente uma ligação. O modelo tem 15 FKs e 15 ligações.

### Entidades

| Entidade | O que guarda | Chave primária |
|---|---|---|
| Usuário | Dados da pessoa, hash da senha e situação da conta (ativa ou desativada) | `cpf` |
| Administrador | Papel extra de um usuário que pode administrar o sistema | `cpf_administrador` (também FK para Usuário) |
| Grupo | Grupos de conversa, com criador e situação | `id` |
| Participação | Quais usuários estão em quais grupos | `id_grupo` + `cpf_usuario` |
| Mensagem | Texto, datas de envio e de edição, e remetente | `id` |
| Entrega | Cada destino de uma mensagem, que é um usuário ou um grupo | `id` |
| Mensagem Excluída | Quem apagou cada mensagem da própria caixa | `id_mensagem` + `cpf_usuario` |
| Amizade | Pares de usuários amigos | `cpf_solicitante` + `cpf_solicitado` |
| Denúncia | Denúncias feitas em um grupo contra um usuário | `id` |

### Ligações

| Ligação | Entidades | Cardinalidade | Coluna (FK) |
|---|---|---|---|
| é | Usuário e Administrador | 1 para 0..1 | `administrador.cpf_administrador` |
| envia | Usuário e Mensagem | 1 para N | `mensagem.cpf_remetente` |
| gera | Mensagem e Entrega | 1 para N | `entrega.id_mensagem` |
| recebe | Usuário e Entrega | 0..1 para N | `entrega.cpf_destinatario` |
| recebe | Grupo e Entrega | 0..1 para N | `entrega.id_grupo` |
| cria | Usuário e Grupo | 1 para N | `grupo.cpf_criador` |
| participa | Usuário e Participação | 1 para N | `participacao.cpf_usuario` |
| reúne | Grupo e Participação | 1 para N | `participacao.id_grupo` |
| denuncia | Usuário e Denúncia | 1 para N | `denuncia.cpf_denunciante` |
| sofre | Usuário e Denúncia | 1 para N | `denuncia.cpf_denunciado` |
| recebe | Grupo e Denúncia | 1 para N | `denuncia.id_grupo` |
| solicita | Usuário e Amizade | 1 para N | `amizade.cpf_solicitante` |
| aceita | Usuário e Amizade | 1 para N | `amizade.cpf_solicitado` |
| exclui | Usuário e Mensagem Excluída | 1 para N | `mensagem_excluida.cpf_usuario` |
| é removida | Mensagem e Mensagem Excluída | 1 para 0..N | `mensagem_excluida.id_mensagem` |

## Decisões de modelagem

Os números entre parênteses se referem aos itens dos requisitos do trabalho.

### CPF como identificador único

O CPF é a chave primária de Usuário, e por isso não pode se repetir. Essa é a regra central do sistema: uma conta por pessoa. Ele é guardado como `CHAR(11)` porque pode começar com zero, que sumiria se fosse um número.

### Senha guardada como hash

A tabela Usuário tem a coluna `senha_hash`. A senha nunca é guardada como texto: o programa gera um **hash**, o resultado de uma função que embaralha a senha de um jeito que não pode ser desfeito. No login, o programa gera o hash da senha digitada e compara com o guardado.

O hash usa o algoritmo scrypt com um **salt**, um valor aleatório diferente para cada senha. Assim, duas pessoas com a mesma senha têm hashes diferentes. O formato guardado é `salt:hash`, que cabe em `VARCHAR(255)`.

### Administrador como papel de um usuário (1.1, 1.11)

O administrador não tem uma conta separada. Ele é um usuário comum com uma linha a mais na tabela Administrador, ligada pelo mesmo CPF. Assim, o administrador usa o sistema com os próprios dados de usuário sem criar uma segunda conta, o que contrariaria a regra de uma conta por pessoa.

### Entrega entre a mensagem e o destino (1.4, 1.5, 1.9, 1.10)

Uma mensagem pode ir para várias pessoas ou vários grupos ao mesmo tempo (1.9). Se a mensagem apontasse direto para um grupo, o texto teria que ser copiado a cada envio. Com a tabela Entrega:

- o texto fica guardado uma única vez em Mensagem;
- cada destino vira uma linha em Entrega;
- cada entrega aponta para **um** usuário **ou** para **um** grupo, por isso a cardinalidade 0..1 desses lados;
- a mensagem para si mesmo (1.10) é uma entrega em que o destinatário é o próprio remetente.

Exemplo: uma mensagem enviada para 3 grupos gera 1 linha em Mensagem e 3 linhas em Entrega.

### Exclusão individual de mensagens (1.8, 2.8)

Apagar a linha da mensagem a faria sumir para todos. Em vez disso, a exclusão é registrada por usuário em Mensagem Excluída. A mensagem some apenas da caixa de quem a excluiu.

Uma coluna de estado em Mensagem não serviria, porque a mesma mensagem pode estar excluída para uma pessoa e não para outra. A cardinalidade é 0..N porque uma mensagem pode não ter sido apagada por ninguém, ou ter sido apagada por várias pessoas.

A edição (1.8) não precisa de tabela própria. A coluna `data_edicao` de Mensagem fica vazia até a primeira alteração.

### Dois papéis na denúncia (1.6, 2.4, 2.5)

Uma denúncia envolve duas pessoas diferentes: quem denuncia e quem é denunciado. Por isso existem duas ligações entre Usuário e Denúncia, cada uma com sua própria coluna:

- `cpf_denunciante`, para registrar o envio da denúncia (1.6);
- `cpf_denunciado`, para contar as denúncias recebidas (2.4) e os motivos pelos quais as pessoas são denunciadas (2.5).

A denúncia também aponta para o grupo onde foi feita, já que o requisito fala em denúncias nos grupos. Na interface, o motivo é escolhido em uma lista padronizada (Spam, Ofensa ou assédio e outros), o que deixa a consulta 2.5 mais útil.

### Amizade por solicitação (2.2)

Os requisitos pedem os usuários com mais amigos, mas não definem o que é um amigo. A escolha foi criar a tabela Amizade. A alternativa, considerar amigo qualquer pessoa com quem houve troca de mensagens, faria um desconhecido virar amigo depois de uma única mensagem.

Amizade é um **autorrelacionamento** de Usuário, explicado no [Glossário](#glossário). As colunas têm papéis definidos: `cpf_solicitante` é quem adicionou o amigo e `cpf_solicitado` é quem foi adicionado. Por isso há duas ligações, **solicita** e **aceita**.

Pedidos pendentes não são guardados: a linha só é criada quando a amizade é confirmada, o que dispensa uma coluna de situação. Na contagem do item 2.2, um usuário pode aparecer em qualquer uma das duas colunas.

### Participação em grupos (1.3, 1.7, 2.3, 2.6)

Um usuário pode estar em vários grupos, e um grupo tem vários usuários. Essa relação de muitos para muitos é resolvida pela tabela Participação. Ela também permite verificar se o usuário pertence ao grupo antes de enviar uma mensagem (1.9). A coluna `cpf_criador` em Grupo identifica quem tem permissão para adicionar e remover membros (1.7).

### Desativação sem apagar dados (1.12)

Usuário e Grupo têm a coluna `situacao`, com os valores `ativo` ou `desativado`. Desativar não apaga nada:

- uma conta desativada não consegue entrar no sistema;
- um grupo desativado não recebe mensagens nem membros novos;
- mensagens, participações e denúncias antigas continuam no banco e entram nas consultas, porque fazem parte do histórico.

Como nenhum usuário ou grupo é apagado, as chaves estrangeiras que apontam para eles não usam `ON DELETE CASCADE`.

## Regras de negócio

Algumas regras não aparecem no desenho do diagrama. A regra geral adotada é: **o banco garante, o programa avisa**. O banco recusa dados inválidos mesmo que o programa tenha um erro. O programa confere antes de gravar, para mostrar uma mensagem amigável, e cuida das regras que dependem de quem está logado, algo que o banco não sabe.

| Regra | Onde garantir | Como | Situação |
|---|---|---|---|
| CPF com exatamente 11 dígitos | Banco | `CHECK chk_usuario_cpf` | Feito |
| Situação só `ativo` ou `desativado` | Banco | `CHECK` em Usuário e Grupo | Feito |
| Cada entrega tem destinatário **ou** grupo, nunca os dois e nunca nenhum | Banco | `CHECK chk_entrega_destino` | Feito |
| Um usuário não pode ser amigo de si mesmo | Banco | `CHECK chk_amizade_diferentes` | Feito |
| Ninguém denuncia a si mesmo | Banco | `CHECK chk_denuncia_diferentes` | Feito |
| O usuário só envia mensagem para grupos dos quais participa (1.9) | Programa e banco | O programa confere a participação; um gatilho em Entrega também vai garantir | Programa feito, gatilho pendente |
| A mesma amizade não pode ser gravada duas vezes, como (Ana, Bruno) e (Bruno, Ana) | Programa e banco | O programa confere; um gatilho com leitura com bloqueio vai garantir mesmo com acessos simultâneos | Programa feito, gatilho pendente |
| Só o criador do grupo adiciona ou remove membros (1.7) | Programa | Compara o usuário logado com `cpf_criador` | Feito |
| Denunciante e denunciado participam do grupo da denúncia | Programa | Consulta em Participação antes de gravar | Feito |
| Só o remetente edita a própria mensagem, e a edição grava `data_edicao` (1.8) | Programa | Condição no `UPDATE` | Feito |
| Usuários e grupos desativados não enviam nem recebem mensagens | Programa | Verifica `situacao` antes de cada ação | Feito |

Termos usados na tabela:

- **`CHECK`**: condição que cada linha precisa cumprir, olhando apenas as colunas da própria linha.
- **Gatilho (trigger)**: código que o banco executa sozinho antes ou depois de uma inserção, alteração ou exclusão. Consegue consultar outras tabelas e cancelar a operação com um erro.
- **Leitura com bloqueio**: consulta feita com `FOR UPDATE`, que trava o trecho consultado até o fim da transação. Impede que duas operações simultâneas gravem a mesma amizade invertida ao mesmo tempo.

## Decisões das consultas

### 2.1 Percentual de mensagens recebidas

Um usuário recebe:

- as mensagens diretas em que ele é o destinatário, incluindo as que enviou para si mesmo;
- as mensagens enviadas aos grupos dos quais participa, sem contar as que ele mesmo enviou.

O percentual é a fatia de cada usuário no total de recebimentos do sistema. Assim, a soma de todos os usuários dá 100%. A data de entrada no grupo não é considerada.

### 2.8 Exclusão automática

Uma mensagem é apagada de vez quando **todos os envolvidos** a excluíram da própria caixa. Os envolvidos são o remetente, os destinatários diretos e os membros atuais dos grupos que receberam a mensagem.

| Tipo de mensagem | Quem precisa excluir |
|---|---|
| Entre duas pessoas | Remetente e destinatário |
| Para si mesmo | Só o próprio usuário |
| Em grupo | Remetente e todos os membros atuais do grupo |
| Para vários destinos (1.9) | Todos os envolvidos em todos os destinos |

A limpeza será feita por um **evento** do MySQL, uma tarefa agendada executada pelo próprio banco a cada minuto. Ao apagar a mensagem, as linhas ligadas a ela em Entrega e Mensagem Excluída são apagadas junto, pelo `ON DELETE CASCADE`. O evento só funciona com o agendador do MySQL ligado (`event_scheduler`).

## Funcionalidades

Todas as funcionalidades estão disponíveis na interface.

- [x] 1.1 Cadastrar usuários e administradores
- [x] 1.2 Cadastrar grupos de conversa
- [x] 1.3 Incluir usuários em grupos
- [x] 1.4 Enviar mensagens entre usuários
- [x] 1.5 Enviar mensagens em grupos
- [x] 1.6 Enviar denúncias nos grupos
- [x] 1.7 Gerenciar os próprios dados e os grupos criados, adicionando ou removendo membros
- [x] 1.8 Alterar e excluir as próprias mensagens
- [x] 1.9 Enviar a mesma mensagem para vários grupos ao mesmo tempo
- [x] 1.10 Enviar mensagens para si mesmo
- [x] 1.11 Administrador com conta de usuário comum
- [x] 1.12 Administrador desativa contas e grupos

## Consultas

| Item | Pergunta | Tabelas envolvidas | Status |
|---|---|---|---|
| 2.1 | Percentual de mensagens que cada usuário recebe | Entrega, Usuário, Participação | Pendente |
| 2.2 | Usuários com mais amigos | Amizade, Usuário | Pendente |
| 2.3 | Quantidade de usuários em cada grupo | Participação, Grupo | Pendente |
| 2.4 | Usuários com mais de 3 denúncias | Denúncia, Usuário | Pendente |
| 2.5 | Motivos mais comuns de denúncia | Denúncia | Pendente |
| 2.6 | Usuários que estão em mais grupos, por quantidade e nome | Participação, Usuário | Pendente |
| 2.7 | Usuário há mais tempo sem enviar mensagens | Mensagem, Usuário | Pendente |
| 2.8 | Excluir mensagens removidas por todos os envolvidos | Mensagem Excluída, Mensagem, Entrega | Pendente |
| 2.9 | Mensagens enviadas ou recebidas por um usuário em um período | Mensagem, Entrega | Pendente |

As consultas ficam em [`sql/03_consultas.sql`](sql/03_consultas.sql). A tela de Relatórios lê esse arquivo e separa cada consulta pelo marcador `-- @consulta 2.x`. Assim, a mesma consulta testada no Workbench é a que roda na interface. A 2.9 usa os parâmetros `:cpf`, `:inicio` e `:fim`, que a interface pede antes de executar.

## Interface

A interface segue o visual de um aplicativo de mensagens de celular. No computador, ela aparece dentro de uma moldura de celular; no celular, ocupa a tela inteira.

| Conversas | Conversa em grupo | Envio para vários destinos (1.9) |
|---|---|---|
| ![Lista de conversas](docs/interface-conversas.png) | ![Conversa em grupo](docs/interface-grupo-chat.png) | ![Nova mensagem para vários destinos](docs/interface-nova-mensagem.png) |

| Detalhes do grupo (1.3, 1.6, 1.7) | Encontrar pessoas | Administração (1.12 e relatórios) |
|---|---|---|
| ![Detalhes do grupo](docs/interface-grupo.png) | ![Encontrar pessoas](docs/interface-contatos.png) | ![Relatórios do administrador](docs/interface-admin.png) |

| Tela | O que permite |
|---|---|
| Entrar | Login com CPF e senha, e cadastro de conta nova |
| Conversas | Lista das conversas com pessoas e grupos, com busca e filtros |
| Conversa | Ler, enviar, editar e excluir mensagens. O botão **+** leva o texto para o envio a vários destinos |
| Nova mensagem | Um mesmo texto para várias pessoas e grupos de uma vez, inclusive para si mesmo |
| Contatos | Buscar pessoas e adicionar amigos |
| Grupos | Criar grupos, ver membros, adicionar, remover, renomear e denunciar |
| Ajustes | Editar nome e e-mail, alterar a senha e sair |
| Admin | Ativar e desativar contas e grupos, criar administradores e executar os relatórios |

## Como executar

### Requisitos

- MySQL 8.0.16 ou mais novo, instalado e em execução (o projeto foi feito no 9.7)
- Node.js 20.6 ou mais novo
- No Ubuntu, para programas em C que se conectam ao MySQL: pacote `libmysqlclient-dev` (não é necessário para este projeto em Node)

### Passo a passo

1. **Crie o banco e as tabelas.** No Windows (PowerShell), dentro da pasta do projeto:
   ```powershell
   mysql -u root -p --commands -e "source sql/01_criar_tabelas.sql"
   ```
   No Linux também funciona com `mysql -u root -p < sql/01_criar_tabelas.sql`.

2. **Instale as dependências do programa:**
   ```powershell
   npm install
   ```

3. **Configure o acesso ao banco.** Copie o `.env.example` para `.env` e preencha a senha do MySQL:
   ```powershell
   Copy-Item .env.example .env
   ```
   O `.env` fica fora do Git, porque tem a senha do banco.

4. **Inicie o servidor:**
   ```powershell
   npm start
   ```
   Abra http://localhost:3000 no navegador.

5. **Crie a primeira conta pela tela de cadastro** e transforme-a em administrador:
   ```powershell
   npm run criar-admin -- 12345678901 "Moderador"
   ```
   Depois disso, novos administradores podem ser criados pela própria interface.

### Dados de teste com senha

Como a senha é guardada como hash, os usuários do `02_dados_teste.sql` precisam de um hash válido. Gere um com:

```powershell
npm run hash-senha -- teste123
```

O resultado pode ser usado na coluna `senha_hash` de todos os usuários de teste: todos terão a senha `teste123`.

### Comandos disponíveis

| Comando | O que faz |
|---|---|
| `npm start` | Inicia o servidor |
| `npm run dev` | Inicia o servidor e reinicia sozinho a cada alteração no código |
| `npm run hash-senha -- SENHA` | Mostra o hash de uma senha |
| `npm run criar-admin -- CPF "Cargo"` | Transforma um usuário em administrador |

## Editor de diagrama

O diagrama foi desenhado em um editor feito em HTML, CSS e JavaScript, que fica na pasta [`diagrama/`](diagrama/). Basta abrir o arquivo `diagrama/index.html` no navegador, sem instalar nada. O botão **Modelo do projeto** carrega o modelo final, com as 9 entidades e as 15 ligações.

Com o editor é possível:

- arrastar as entidades;
- ligar duas entidades e definir o nome e a cardinalidade da ligação;
- editar nome, cor e atributos de cada entidade, marcando PK e FK;
- ver o diagrama em tela cheia;
- exportar o diagrama em PNG;
- salvar e abrir o diagrama em arquivo `.json`.

**Edição de uma ligação.** O painel mostra a leitura da cardinalidade em uma frase, para conferir se o sentido está certo:

![Painel de edição de uma ligação](docs/editor-ligacao.png)

**Edição de uma entidade:**

![Painel de edição de uma entidade](docs/editor-entidade.png)

## Glossário

| Termo | Significado |
|---|---|
| SGBD | Sistema Gerenciador de Banco de Dados, o programa que guarda e consulta os dados (aqui, o MySQL) |
| DER | Diagrama Entidade Relacionamento, o desenho das tabelas e das ligações entre elas |
| Entidade | Algo sobre o que o sistema guarda dados. Vira uma tabela |
| Atributo | Uma característica da entidade, como nome ou data. Vira uma coluna |
| Chave primária (PK) | Coluna, ou conjunto de colunas, que identifica cada linha de forma única |
| Chave composta | Chave primária formada por mais de uma coluna. A combinação delas é que não pode se repetir |
| Chave estrangeira (FK) | Coluna que aponta para a chave primária de outra tabela, criando a ligação entre as duas |
| Cardinalidade | Quantas linhas de um lado se ligam a uma linha do outro (1, 0..1, N, 0..N) |
| Muitos para muitos (N:N) | Relação em que os dois lados podem ter várias ligações. Exige uma tabela intermediária |
| Autorrelacionamento | Ligação de uma entidade com ela mesma, como um usuário que é amigo de outro usuário |
| Hash | Resultado de uma função que embaralha um texto de forma irreversível. Usado para guardar senhas |
| Transação | Bloco de comandos do tipo "tudo ou nada": se um falhar, todos são desfeitos |
| API | Conjunto de endereços que a interface chama para ler e gravar dados no servidor |
| Injeção de SQL | Ataque em que alguém digita comandos SQL no lugar de dados. Evitado enviando os valores separados do comando |
| `CHAR(11)` | Texto de tamanho fixo com 11 caracteres. Usado para o CPF, que sempre tem 11 dígitos |
| `VARCHAR(n)` | Texto de tamanho variável, com até n caracteres |
| `DATETIME` | Data e hora |

## Declaração de uso de IA

> Rascunho a ser revisado e completado pelo autor antes da entrega.

| Campo | Descrição |
|---|---|
| Ferramenta | Claude (Anthropic) |
| Finalidade | Orientação de estudos, revisão da modelagem e do SQL, geração do editor de diagrama, da interface web e do servidor Node.js, e rascunho desta documentação |
| Etapas em que foi usada | Planejamento do trabalho; revisão das ligações e cardinalidades do DER; criação do editor visual da pasta `diagrama/`; correções do `01_criar_tabelas.sql`, tabela `denuncia`, os 6 CHECKs e a coluna `senha_hash`; criação do programa da pasta `src/` (servidor, rotas e interface); README e capturas de tela |
| Grau de intervenção humana | As decisões de modelagem (entidades, ligações, cardinalidades, definição de amizade, senha, regras de negócio e decisões das consultas 2.1 e 2.8) foram tomadas pelo autor. O SQL das tabelas foi escrito pelo autor e corrigido com ajuda da IA. O editor de diagrama, o servidor e a interface foram gerados pela IA a partir do planejamento definido com o autor. As consultas 2.1 a 2.9, os gatilhos, o evento e os dados de teste são escritos pelo autor. _Completar ao final._ |
| Forma de validação | Conferência de cada ligação com os requisitos e da regra de uma ligação para cada chave estrangeira; execução do script SQL no MySQL; testes manuais dos CHECKs; testes de cada tela da interface. _Completar com os testes das consultas._ |

## Autor

**Mateus de Souza Fonseca**
Estudante de Engenharia de Computação

[GitHub](https://github.com/Mateus-Fonseca847)
