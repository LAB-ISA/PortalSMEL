-- Placar ao vivo, etapa 1: registro de cada partida (versão, estado, hora de finalização) e histórico de alterações.
-- Só cria tabelas e copia dados; não altera nem apaga nada que já existe. Reversão: ver docs/operacao.md (placar).

-- CreateTable
CREATE TABLE `partidas_placar` (
    `id` VARCHAR(191) NOT NULL,
    `chaveamento_id` VARCHAR(191) NOT NULL,
    `partida_id` VARCHAR(40) NOT NULL,
    `estado` VARCHAR(20) NOT NULL DEFAULT 'programada',
    `placar` JSON NULL,
    `versao` INTEGER NOT NULL DEFAULT 0,
    `iniciada_em` DATETIME(3) NULL,
    `finalizada_em` DATETIME(3) NULL,
    `sem_horario` BOOLEAN NOT NULL DEFAULT false,
    `atualizado_por_id` VARCHAR(36) NULL,
    `atualizado_por` VARCHAR(150) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `partidas_placar_chaveamento_id_finalizada_em_idx`(`chaveamento_id`, `finalizada_em`),
    UNIQUE INDEX `partidas_placar_chaveamento_id_partida_id_key`(`chaveamento_id`, `partida_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `placar_alteracoes` (
    `id` VARCHAR(191) NOT NULL,
    `categoria_id` VARCHAR(36) NOT NULL,
    `chaveamento_id` VARCHAR(36) NOT NULL,
    `partida_id` VARCHAR(40) NOT NULL,
    `partida_rotulo` VARCHAR(120) NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `antes` JSON NULL,
    `depois` JSON NULL,
    `versao` INTEGER NOT NULL,
    `admin_id` VARCHAR(36) NULL,
    `admin_nome` VARCHAR(150) NOT NULL,
    `origem` VARCHAR(20) NOT NULL DEFAULT 'painel',
    `operacao_id` VARCHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `placar_alteracoes_operacao_id_key`(`operacao_id`),
    INDEX `placar_alteracoes_categoria_id_created_at_idx`(`categoria_id`, `created_at`),
    INDEX `placar_alteracoes_chaveamento_id_partida_id_idx`(`chaveamento_id`, `partida_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `partidas_placar` ADD CONSTRAINT `partidas_placar_chaveamento_id_fkey` FOREIGN KEY (`chaveamento_id`) REFERENCES `chaveamentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill idempotente: cada placar que já está no bloco `chaveamentos.placares` ganha um registro: finalizado, ou em andamento quando é parcial.
-- A hora real desses placares é desconhecida: `finalizada_em` fica nulo e `sem_horario` marca o caso (nada inventado).
INSERT IGNORE INTO `partidas_placar`
    (`id`, `chaveamento_id`, `partida_id`, `estado`, `placar`, `versao`, `finalizada_em`, `sem_horario`, `created_at`, `updated_at`)
SELECT UUID(), c.`id`, k.`pid`,
       -- Placar com "finalizada": false é o parcial de uma partida em andamento; sem o campo, é placar final.
       IF(JSON_EXTRACT(c.`placares`, CONCAT('$."', k.`pid`, '".finalizada')) = CAST('false' AS JSON), 'em_andamento', 'finalizada'),
       JSON_EXTRACT(c.`placares`, CONCAT('$."', k.`pid`, '"')), 1, NULL,
       IF(JSON_EXTRACT(c.`placares`, CONCAT('$."', k.`pid`, '".finalizada')) = CAST('false' AS JSON), false, true),
       CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM `chaveamentos` c,
     JSON_TABLE(JSON_KEYS(c.`placares`), '$[*]' COLUMNS (`pid` VARCHAR(40) PATH '$')) k
WHERE JSON_TYPE(c.`placares`) = 'OBJECT';

-- Uma linha de histórico para cada placar importado (só uma vez por partida).
INSERT INTO `placar_alteracoes`
    (`id`, `categoria_id`, `chaveamento_id`, `partida_id`, `partida_rotulo`, `tipo`, `antes`, `depois`, `versao`, `admin_id`,
     `admin_nome`, `origem`, `created_at`)
SELECT UUID(), c.`categoria_id`, p.`chaveamento_id`, p.`partida_id`, p.`partida_id`, 'importado', NULL, p.`placar`, p.`versao`, NULL,
       'Sistema (placar anterior ao histórico)', 'importacao', CURRENT_TIMESTAMP(3)
FROM `partidas_placar` p
JOIN `chaveamentos` c ON c.`id` = p.`chaveamento_id`
WHERE NOT EXISTS (
    SELECT 1 FROM `placar_alteracoes` a
    WHERE a.`chaveamento_id` = p.`chaveamento_id` AND a.`partida_id` = p.`partida_id`
  );
