/*
TRABALHO BANCO DE DADOS 26/2
Mateus de Souza Fonseca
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
