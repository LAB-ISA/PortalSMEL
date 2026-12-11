-- CreateTable
CREATE TABLE `itens_estrutura` (
    `id` VARCHAR(191) NOT NULL,
    `evento_id` VARCHAR(191) NOT NULL,
    `grupo` VARCHAR(20) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `quantidade` INTEGER NOT NULL DEFAULT 1,
    `unidade` VARCHAR(30) NULL,
    `situacao` ENUM('A_PEDIR', 'PEDIDO', 'RECEBIDO') NOT NULL DEFAULT 'A_PEDIR',
    `fornecedor` VARCHAR(150) NULL,
    `observacao` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `itens_estrutura_evento_id_grupo_idx`(`evento_id`, `grupo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tarefas_estrutura` (
    `id` VARCHAR(191) NOT NULL,
    `evento_id` VARCHAR(191) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `responsavel` VARCHAR(120) NULL,
    `prazo` DATE NULL,
    `concluida_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `tarefas_estrutura_evento_id_concluida_em_idx`(`evento_id`, `concluida_em`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `itens_estrutura` ADD CONSTRAINT `itens_estrutura_evento_id_fkey` FOREIGN KEY (`evento_id`) REFERENCES `eventos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tarefas_estrutura` ADD CONSTRAINT `tarefas_estrutura_evento_id_fkey` FOREIGN KEY (`evento_id`) REFERENCES `eventos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

