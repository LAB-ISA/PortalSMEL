-- Sessões emitidas antes da última redefinição de senha deixam de valer.
ALTER TABLE `users` ADD COLUMN `senha_alterada_em` DATETIME(3) NULL;
