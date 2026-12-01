/*
TRABALHO BANCO DE DADOS 26/2
Mateus de Souza Fonseca

Objetivo desse arquivo:
Consultas que respondem às perguntas 2.1 a 2.9 do enunciado.

COMO A INTERFACE USA ESTE ARQUIVO
A tela de Relatórios lê este arquivo e separa as consultas pelos marcadores
"-- @consulta 2.x". A consulta testada no Workbench é a mesma que roda na interface.

Regras para cada bloco:
- Comece com a linha "-- @consulta 2.x" (o código da pergunta).
- Escreva um único SELECT, terminado em ponto e vírgula.
- Comentários dentro do bloco são permitidos.
- Parâmetros são escritos como :nome. A 2.9 usa :cpf, :inicio e :fim,
  e a interface pede esses valores antes de executar.
  No Workbench, teste com valores fixos e troque pelos parâmetros depois.

A 2.8 não fica aqui: ela é a exclusão automática feita pelo evento do banco.
*/

USE chatcpf;

-- @consulta 2.1
-- Percentual de mensagens que cada usuário recebe.
-- Decisão: contam as mensagens diretas e as dos grupos em que o usuário participa,
-- sem contar as que ele mesmo enviou. O total é a soma de todos os recebimentos.


-- @consulta 2.2
-- Usuários com mais amigos.
-- Um usuário pode aparecer como cpf_solicitante ou como cpf_solicitado.


-- @consulta 2.3
-- Quantidade de usuários em cada grupo.


-- @consulta 2.4
-- Usuários com mais de 3 denúncias recebidas.


-- @consulta 2.5
-- Motivos mais comuns pelos quais as pessoas são denunciadas.


-- @consulta 2.6
-- Usuários que estão em mais grupos, ordenados por quantidade de grupos e nome.


-- @consulta 2.7
-- Usuário que está há mais tempo sem enviar mensagens.


-- @consulta 2.9
-- Quantas mensagens um usuário enviou ou recebeu em um período.
-- Parâmetros: :cpf, :inicio e :fim.

