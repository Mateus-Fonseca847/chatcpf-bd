# ChatCPF

Banco de dados de um aplicativo de mensagens instantâneas em que cada pessoa tem apenas uma conta, identificada pelo CPF.

Projeto individual da disciplina de Banco de Dados, desenvolvido com o SGBD (Sistema Gerenciador de Banco de Dados) MySQL.

> **Status:** em desenvolvimento. A modelagem está concluída. O SQL e o programa ainda estão em construção.

## Sumário

- [Motivação](#motivação)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Modelo de dados](#modelo-de-dados)
- [Decisões de modelagem](#decisões-de-modelagem)
- [Regras de negócio](#regras-de-negócio)
- [Funcionalidades](#funcionalidades)
- [Consultas](#consultas)
- [Como executar](#como-executar)
- [Editor de diagrama](#editor-de-diagrama)
- [Glossário](#glossário)
- [Autor](#autor)

## Motivação

Contas falsas e perfis duplicados facilitam a desinformação em plataformas de mensagens. A proposta do ChatCPF é usar o CPF como identificador único de cada usuário. Assim, cada pessoa só consegue ter uma conta, o que reduz perfis falsos e torna as interações rastreáveis.

## Tecnologias

| Item | Uso |
|---|---|
| MySQL | Armazenamento dos dados e execução das consultas |
| _A definir_ | Linguagem do programa que se conecta ao banco |
| HTML, CSS e JavaScript | Editor visual usado para desenhar o diagrama |

## Estrutura do repositório

```
chatcpf-bd/
  README.md                   documentação do projeto
  .gitignore                  arquivos que o Git deve ignorar, como senhas
  diagrama/                   editor visual do diagrama (abrir index.html)
  docs/                       imagens do diagrama e capturas de tela
  sql/
    01_criar_tabelas.sql      criação das tabelas e das restrições
    02_dados_teste.sql        dados fictícios para testes
    03_consultas.sql          consultas que respondem às perguntas do sistema
  src/                        código do programa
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
| Usuário | Dados da pessoa e situação da conta (ativa ou desativada) | `cpf` |
| Administrador | Papel extra de um usuário que pode administrar o sistema | `cpf` (também FK para Usuário) |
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
| é | Usuário e Administrador | 1 para 0..1 | `administrador.cpf` |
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

O CPF é a chave primária de Usuário, e por isso não pode se repetir. Essa é a regra central do sistema: uma conta por pessoa.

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

A cardinalidade é 0..N porque uma mensagem pode não ter sido apagada por ninguém, ou ter sido apagada por várias pessoas. Isso permite responder o item 2.8: quando todos os envolvidos apagaram, a mensagem pode ser removida de vez.

A edição (1.8) não precisa de tabela própria. A coluna `data_edicao` de Mensagem fica vazia até a primeira alteração.

### Dois papéis na denúncia (1.6, 2.4, 2.5)

Uma denúncia envolve duas pessoas diferentes: quem denuncia e quem é denunciado. Por isso existem duas ligações entre Usuário e Denúncia, cada uma com sua própria coluna:

- `cpf_denunciante`, para registrar o envio da denúncia (1.6);
- `cpf_denunciado`, para contar as denúncias recebidas (2.4) e os motivos pelos quais as pessoas são denunciadas (2.5).

A denúncia também aponta para o grupo onde foi feita, já que o requisito fala em denúncias nos grupos.

### Amizade por solicitação (2.2)

Os requisitos pedem os usuários com mais amigos, mas não definem o que é um amigo. A escolha foi criar a tabela Amizade. A alternativa, considerar amigo qualquer pessoa com quem houve troca de mensagens, faria um desconhecido virar amigo depois de uma única mensagem.

Amizade é um **autorrelacionamento** de Usuário, explicado no [Glossário](#glossário). As colunas têm papéis definidos: `cpf_solicitante` é quem pediu a amizade e `cpf_solicitado` é quem aceitou. Por isso há duas ligações, **solicita** e **aceita**.

### Participação em grupos (1.3, 1.7, 2.3, 2.6)

Um usuário pode estar em vários grupos, e um grupo tem vários usuários. Essa relação de muitos para muitos é resolvida pela tabela Participação. Ela também permite verificar se o usuário pertence ao grupo antes de enviar uma mensagem (1.9). A coluna `cpf_criador` em Grupo identifica quem tem permissão para adicionar e remover membros (1.7).

### Desativação sem apagar dados (1.12)

Usuário e Grupo têm a coluna `situacao`. Desativar uma conta ou um grupo muda essa coluna, sem apagar o histórico de mensagens e denúncias.

## Regras de negócio

Algumas regras não aparecem no desenho do diagrama e precisam ser garantidas pelo banco ou pelo programa.

| Regra | Onde garantir |
|---|---|
| Cada entrega tem destinatário **ou** grupo, nunca os dois e nunca nenhum | _A definir_ |
| O usuário só envia mensagem para grupos dos quais participa (1.9) | _A definir_ |
| Só o criador do grupo adiciona ou remove membros (1.7) | _A definir_ |
| Um usuário não pode ser amigo de si mesmo | _A definir_ |
| A mesma amizade não pode ser gravada duas vezes, como (Ana, Bruno) e (Bruno, Ana) | _A definir_ |
| Usuários e grupos desativados não enviam nem recebem mensagens | _A definir_ |

### Pontos em aberto

- **2.1:** decidir se cada membro de um grupo conta como destinatário de uma mensagem enviada ao grupo.
- **2.8:** em uma conversa entre duas pessoas, a regra é "ambos apagaram". Falta definir a regra para mensagens de grupo (por exemplo, todos os membros apagaram) e para mensagens para si mesmo (uma exclusão já basta).

## Funcionalidades

- [ ] 1.1 Cadastrar usuários e administradores
- [ ] 1.2 Cadastrar grupos de conversa
- [ ] 1.3 Incluir usuários em grupos
- [ ] 1.4 Enviar mensagens entre usuários
- [ ] 1.5 Enviar mensagens em grupos
- [ ] 1.6 Enviar denúncias nos grupos
- [ ] 1.7 Gerenciar os próprios dados e os grupos criados, adicionando ou removendo membros
- [ ] 1.8 Alterar e excluir as próprias mensagens
- [ ] 1.9 Enviar a mesma mensagem para vários grupos ao mesmo tempo
- [ ] 1.10 Enviar mensagens para si mesmo
- [ ] 1.11 Administrador com conta de usuário comum
- [ ] 1.12 Administrador desativa contas e grupos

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

As consultas ficam em [`sql/03_consultas.sql`](sql/03_consultas.sql).

## Como executar

> Esta seção será completada quando o programa estiver pronto.

### Requisitos

- MySQL instalado e em execução
- _Linguagem e biblioteca de conexão a definir_
- No Ubuntu, para programas em C: pacote `libmysqlclient-dev`

### Passo a passo

1. Clone o repositório.
2. Crie o banco e as tabelas:
   ```bash
   mysql -u SEU_USUARIO -p < sql/01_criar_tabelas.sql
   ```
3. Carregue os dados de teste:
   ```bash
   mysql -u SEU_USUARIO -p < sql/02_dados_teste.sql
   ```
4. Configure o acesso ao banco. _A definir._
5. Compile e execute o programa. _A definir._

Usuário e senha do banco não devem ficar no código. Eles devem ficar em um arquivo `.env`, que já está listado no `.gitignore`.

## Editor de diagrama

O diagrama foi desenhado em um editor feito em HTML, CSS e JavaScript, que fica na pasta [`diagrama/`](diagrama/). Basta abrir o arquivo `diagrama/index.html` no navegador, sem instalar nada.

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
| `CHAR(11)` | Texto de tamanho fixo com 11 caracteres. Usado para o CPF, que sempre tem 11 dígitos |
| `VARCHAR(n)` | Texto de tamanho variável, com até n caracteres |
| `DATETIME` | Data e hora |

## Declaração de uso de IA

> Rascunho a ser revisado e completado pelo autor antes da entrega.

| Campo | Descrição |
|---|---|
| Ferramenta | Claude (Anthropic) |
| Finalidade | Orientação de estudos, revisão da modelagem, geração do editor de diagrama e rascunho desta documentação |
| Etapas em que foi usada | Planejamento do trabalho, revisão das ligações e cardinalidades do DER, criação do editor visual da pasta `diagrama/` e primeira versão deste README |
| Grau de intervenção humana | As decisões de modelagem (entidades, ligações, cardinalidades e definição de amizade) foram tomadas e revisadas pelo autor. O editor de diagrama foi gerado pela IA e é apenas uma ferramenta de desenho, não faz parte do sistema avaliado. _Completar com o uso nas etapas de SQL e programa._ |
| Forma de validação | Conferência de cada ligação com os requisitos do trabalho e da regra de uma ligação para cada chave estrangeira. _Completar com os testes das consultas e do programa._ |

## Autor

**Mateus de Souza Fonseca**
Estudante de Engenharia de Computação

[GitHub](https://github.com/Mateus-Fonseca847)
