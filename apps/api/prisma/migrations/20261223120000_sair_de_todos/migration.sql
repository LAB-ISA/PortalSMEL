-- "Sair de todos os aparelhos": tokens emitidos antes desta data deixam de valer.
ALTER TABLE `admin_users` ADD COLUMN `sessoes_encerradas_em` DATETIME(3) NULL;

ALTER TABLE `users` ADD COLUMN `sessoes_encerradas_em` DATETIME(3) NULL;
