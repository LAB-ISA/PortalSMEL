-- Bloqueio de login por conta: senhas erradas seguidas e até quando a conta fica sem entrar.
ALTER TABLE `admin_users` ADD COLUMN `login_bloqueado_ate` DATETIME(3) NULL,
    ADD COLUMN `tentativas_login` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `users` ADD COLUMN `login_bloqueado_ate` DATETIME(3) NULL,
    ADD COLUMN `tentativas_login` INTEGER NOT NULL DEFAULT 0;
