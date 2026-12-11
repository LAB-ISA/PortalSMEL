-- AlterTable
ALTER TABLE `inscricoes` ADD COLUMN `lembrete_enviado_em` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `avisos_inscritos` (
    `id` VARCHAR(191) NOT NULL,
    `admin_id` VARCHAR(191) NOT NULL,
    `modalidade_id` VARCHAR(191) NOT NULL,
    `categoria_id` VARCHAR(191) NULL,
    `assunto` VARCHAR(150) NOT NULL,
    `mensagem` TEXT NOT NULL,
    `incluiu_lista_espera` BOOLEAN NOT NULL DEFAULT false,
    `destinatarios` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `avisos_inscritos_modalidade_id_created_at_idx`(`modalidade_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `emails_pendentes` (
    `id` VARCHAR(191) NOT NULL,
    `para` VARCHAR(180) NOT NULL,
    `assunto` VARCHAR(200) NOT NULL,
    `texto` TEXT NOT NULL,
    `html` TEXT NOT NULL,
    `tentativas` INTEGER NOT NULL DEFAULT 0,
    `proxima_tentativa_em` DATETIME(3) NOT NULL,
    `ultimo_erro` VARCHAR(500) NULL,
    `enviado_em` DATETIME(3) NULL,
    `falhou_em` DATETIME(3) NULL,
    `aviso_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `emails_pendentes_enviado_em_falhou_em_proxima_tentativa_em_idx`(`enviado_em`, `falhou_em`, `proxima_tentativa_em`),
    INDEX `emails_pendentes_aviso_id_idx`(`aviso_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `avisos_inscritos` ADD CONSTRAINT `avisos_inscritos_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admin_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `avisos_inscritos` ADD CONSTRAINT `avisos_inscritos_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidades`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `avisos_inscritos` ADD CONSTRAINT `avisos_inscritos_categoria_id_fkey` FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `emails_pendentes` ADD CONSTRAINT `emails_pendentes_aviso_id_fkey` FOREIGN KEY (`aviso_id`) REFERENCES `avisos_inscritos`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

