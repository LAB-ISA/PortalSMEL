-- CreateTable
CREATE TABLE `chaveamentos` (
    `id` VARCHAR(191) NOT NULL,
    `categoria_id` VARCHAR(191) NOT NULL,
    `formato` ENUM('MATA_MATA', 'GRUPOS_MATA_MATA', 'TODOS_CONTRA_TODOS') NOT NULL DEFAULT 'MATA_MATA',
    `grupos` INTEGER NULL,
    `classificados` INTEGER NULL,
    `estrutura` JSON NULL,
    `placares` JSON NOT NULL,
    `sorteado_em` DATETIME(3) NULL,
    `sorteios` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `chaveamentos_categoria_id_key`(`categoria_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `participantes_chave` (
    `id` VARCHAR(191) NOT NULL,
    `chaveamento_id` VARCHAR(191) NOT NULL,
    `inscricao_id` VARCHAR(191) NULL,
    `nome` VARCHAR(200) NOT NULL,
    `cabeca_de_chave` BOOLEAN NOT NULL DEFAULT false,
    `situacao` ENUM('NO_SORTEIO', 'ESPERA', 'DESISTENTE') NOT NULL,
    `substituto_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `participantes_chave_inscricao_id_idx`(`inscricao_id`),
    UNIQUE INDEX `participantes_chave_chaveamento_id_inscricao_id_key`(`chaveamento_id`, `inscricao_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `chaveamentos` ADD CONSTRAINT `chaveamentos_categoria_id_fkey` FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participantes_chave` ADD CONSTRAINT `participantes_chave_chaveamento_id_fkey` FOREIGN KEY (`chaveamento_id`) REFERENCES `chaveamentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `participantes_chave` ADD CONSTRAINT `participantes_chave_inscricao_id_fkey` FOREIGN KEY (`inscricao_id`) REFERENCES `inscricoes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

