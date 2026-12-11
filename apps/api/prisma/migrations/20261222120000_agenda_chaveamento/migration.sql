-- Hora e quadra de cada partida do chaveamento ("Minha chave" e placar ao vivo mostram).
ALTER TABLE `chaveamentos` ADD COLUMN `agenda` JSON NULL;
