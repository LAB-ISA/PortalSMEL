-- Controle de partidas (etapa 2 do placar ao vivo): só acrescenta colunas; os placares atuais não mudam.
ALTER TABLE `partidas_placar`
  ADD COLUMN `responsavel_id` VARCHAR(36) NULL,
  ADD COLUMN `responsavel_nome` VARCHAR(150) NULL,
  ADD COLUMN `responsavel_desde` DATETIME(3) NULL,
  ADD COLUMN `responsavel_visto_em` DATETIME(3) NULL,
  ADD COLUMN `correcao` JSON NULL;

ALTER TABLE `placar_alteracoes`
  ADD COLUMN `estado_antes` VARCHAR(20) NULL,
  ADD COLUMN `estado_depois` VARCHAR(20) NULL,
  ADD COLUMN `motivo` VARCHAR(300) NULL;
