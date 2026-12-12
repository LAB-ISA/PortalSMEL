-- CreateTable
CREATE TABLE `codigos_login_painel` (
    `id` VARCHAR(191) NOT NULL,
    `admin_id` VARCHAR(191) NOT NULL,
    `desafio_hash` CHAR(64) NOT NULL,
    `codigo_hash` CHAR(64) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,
    `tentativas` INTEGER NOT NULL DEFAULT 0,
    `reenvios` INTEGER NOT NULL DEFAULT 0,
    `enviado_em` DATETIME(3) NOT NULL,
    `usado_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `codigos_login_painel_desafio_hash_key`(`desafio_hash`),
    INDEX `codigos_login_painel_admin_id_idx`(`admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aparelhos_painel` (
    `id` VARCHAR(191) NOT NULL,
    `admin_id` VARCHAR(191) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,
    `ultimo_uso_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `aparelhos_painel_token_hash_key`(`token_hash`),
    INDEX `aparelhos_painel_admin_id_idx`(`admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `codigos_login_painel` ADD CONSTRAINT `codigos_login_painel_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admin_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aparelhos_painel` ADD CONSTRAINT `aparelhos_painel_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admin_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

