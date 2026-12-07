-- AlterTable
ALTER TABLE `users` ADD COLUMN `cidade` VARCHAR(120) NULL,
    ADD COLUMN `email_confirmacao_enviado_em` DATETIME(3) NULL,
    ADD COLUMN `email_confirmacao_expira_em` DATETIME(3) NULL,
    ADD COLUMN `email_confirmacao_token_hash` VARCHAR(64) NULL,
    ADD COLUMN `email_confirmado_em` DATETIME(3) NULL,
    ADD COLUMN `genero` ENUM('FEMININO', 'MASCULINO', 'OUTRO', 'NAO_INFORMADO') NULL,
    ADD COLUMN `telefone` VARCHAR(20) NULL;

-- CreateTable
CREATE TABLE `dependentes` (
    `id` VARCHAR(191) NOT NULL,
    `responsavel_id` VARCHAR(191) NOT NULL,
    `nome_completo` VARCHAR(150) NOT NULL,
    `cpf` CHAR(11) NOT NULL,
    `data_nascimento` DATE NOT NULL,
    `genero` ENUM('FEMININO', 'MASCULINO', 'OUTRO', 'NAO_INFORMADO') NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `dependentes_responsavel_id_idx`(`responsavel_id`),
    UNIQUE INDEX `dependentes_responsavel_id_cpf_key`(`responsavel_id`, `cpf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tipos_documento` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(60) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `descricao` TEXT NULL,
    `reaproveitavel` BOOLEAN NOT NULL,
    `ordem` INTEGER NOT NULL DEFAULT 0,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tipos_documento_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documentos_pessoa` (
    `id` VARCHAR(191) NOT NULL,
    `tipo_id` VARCHAR(191) NOT NULL,
    `usuario_id` VARCHAR(191) NULL,
    `dependente_id` VARCHAR(191) NULL,
    `dono_chave` VARCHAR(50) NOT NULL,
    `caminho_arquivo` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `tamanho_bytes` INTEGER NOT NULL,
    `nome_arquivo` VARCHAR(150) NOT NULL,
    `status` ENUM('EM_ANALISE', 'APROVADO', 'RECUSADO') NOT NULL DEFAULT 'EM_ANALISE',
    `motivo_recusa` VARCHAR(300) NULL,
    `avaliado_por_id` VARCHAR(191) NULL,
    `avaliado_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `documentos_pessoa_status_idx`(`status`),
    INDEX `documentos_pessoa_usuario_id_idx`(`usuario_id`),
    INDEX `documentos_pessoa_dependente_id_idx`(`dependente_id`),
    INDEX `documentos_pessoa_avaliado_por_id_idx`(`avaliado_por_id`),
    UNIQUE INDEX `documentos_pessoa_dono_chave_tipo_id_key`(`dono_chave`, `tipo_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `users_email_confirmacao_token_hash_key` ON `users`(`email_confirmacao_token_hash`);

-- AddForeignKey
ALTER TABLE `dependentes` ADD CONSTRAINT `dependentes_responsavel_id_fkey` FOREIGN KEY (`responsavel_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_pessoa` ADD CONSTRAINT `documentos_pessoa_tipo_id_fkey` FOREIGN KEY (`tipo_id`) REFERENCES `tipos_documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_pessoa` ADD CONSTRAINT `documentos_pessoa_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_pessoa` ADD CONSTRAINT `documentos_pessoa_dependente_id_fkey` FOREIGN KEY (`dependente_id`) REFERENCES `dependentes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_pessoa` ADD CONSTRAINT `documentos_pessoa_avaliado_por_id_fkey` FOREIGN KEY (`avaliado_por_id`) REFERENCES `admin_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Contas criadas antes da confirmação de e-mail entram como confirmadas (ninguém fica trancado).
UPDATE `users` SET `email_confirmado_em` = `created_at` WHERE `email_confirmado_em` IS NULL;
