-- CreateTable
CREATE TABLE `acoes_admin` (
    `id` VARCHAR(191) NOT NULL,
    `admin_id` VARCHAR(191) NULL,
    `admin_nome` VARCHAR(150) NOT NULL,
    `tipo` VARCHAR(40) NOT NULL,
    `alvo` VARCHAR(20) NOT NULL,
    `alvo_id` VARCHAR(36) NOT NULL,
    `descricao` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `acoes_admin_created_at_idx`(`created_at`),
    INDEX `acoes_admin_alvo_alvo_id_idx`(`alvo`, `alvo_id`),
    INDEX `acoes_admin_admin_id_created_at_idx`(`admin_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `acoes_admin` ADD CONSTRAINT `acoes_admin_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admin_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

