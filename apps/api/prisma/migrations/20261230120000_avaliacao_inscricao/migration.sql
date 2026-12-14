-- CreateTable
CREATE TABLE `avaliacoes_inscricao` (
    `id` VARCHAR(191) NOT NULL,
    `inscricao_id` VARCHAR(191) NOT NULL,
    `nota` TINYINT NOT NULL,
    `comentario` VARCHAR(1000) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `avaliacoes_inscricao_inscricao_id_key`(`inscricao_id`),
    INDEX `avaliacoes_inscricao_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `avaliacoes_inscricao` ADD CONSTRAINT `avaliacoes_inscricao_inscricao_id_fkey` FOREIGN KEY (`inscricao_id`) REFERENCES `inscricoes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
