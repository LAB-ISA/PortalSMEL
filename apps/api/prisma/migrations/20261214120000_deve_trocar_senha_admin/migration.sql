-- Gestor com senha definida pela administração troca a senha no primeiro acesso.
ALTER TABLE `admin_users` ADD COLUMN `deve_trocar_senha` BOOLEAN NOT NULL DEFAULT false;
