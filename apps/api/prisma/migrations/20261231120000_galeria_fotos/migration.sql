-- AlterTable
ALTER TABLE `eventos` ADD COLUMN `album_url` VARCHAR(300) NULL;

-- CreateTable
CREATE TABLE `fotos_galeria` (
    `id` VARCHAR(191) NOT NULL,
    `evento_id` VARCHAR(191) NOT NULL,
    `modalidade_id` VARCHAR(191) NULL,
    `arquivo` VARCHAR(100) NOT NULL,
    `miniatura` VARCHAR(100) NOT NULL,
    `legenda` VARCHAR(160) NULL,
    `enviada_por_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fotos_galeria_evento_id_created_at_idx`(`evento_id`, `created_at`),
    INDEX `fotos_galeria_modalidade_id_idx`(`modalidade_id`),
    INDEX `fotos_galeria_enviada_por_id_idx`(`enviada_por_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `fotos_galeria` ADD CONSTRAINT `fotos_galeria_evento_id_fkey` FOREIGN KEY (`evento_id`) REFERENCES `eventos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fotos_galeria` ADD CONSTRAINT `fotos_galeria_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidades`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fotos_galeria` ADD CONSTRAINT `fotos_galeria_enviada_por_id_fkey` FOREIGN KEY (`enviada_por_id`) REFERENCES `admin_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
