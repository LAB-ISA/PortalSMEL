-- Provas por tempo e baterias com notas (etapa 3 do placar ao vivo): só cria uma tabela; nada do que existe muda.
CREATE TABLE `provas` (
    `id` VARCHAR(191) NOT NULL,
    `chaveamento_id` VARCHAR(191) NOT NULL,
    `dados` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `provas_chaveamento_id_key`(`chaveamento_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `provas` ADD CONSTRAINT `provas_chaveamento_id_fkey` FOREIGN KEY (`chaveamento_id`) REFERENCES `chaveamentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
