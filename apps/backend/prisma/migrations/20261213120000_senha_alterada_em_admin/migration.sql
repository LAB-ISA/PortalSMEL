-- Sessões do painel emitidas antes da última troca de senha deixam de valer.
ALTER TABLE `admin_users` ADD COLUMN `senha_alterada_em` DATETIME(3) NULL;
