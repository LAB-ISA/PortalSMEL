-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `email` VARCHAR(180) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('ADMIN') NOT NULL DEFAULT 'ADMIN',
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `modalidades` (
    `id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `descricao` TEXT NULL,
    `local` VARCHAR(200) NOT NULL,
    `data_resumo` VARCHAR(120) NOT NULL,
    `horario_resumo` VARCHAR(120) NOT NULL,
    `contato_nome` VARCHAR(120) NULL,
    `contato_whatsapp` VARCHAR(30) NULL,
    `ativa` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `modalidades_nome_key`(`nome`),
    UNIQUE INDEX `modalidades_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categorias` (
    `id` VARCHAR(191) NOT NULL,
    `modalidade_id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `tamanho_equipe` INTEGER NOT NULL DEFAULT 1,
    `limite_vagas` INTEGER NOT NULL,
    `idade_minima` INTEGER NULL,
    `idade_maxima` INTEGER NULL,
    `data_hora_inicio` DATETIME(3) NULL,
    `inscricoes_abertas` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `categorias_slug_key`(`slug`),
    INDEX `categorias_modalidade_id_idx`(`modalidade_id`),
    UNIQUE INDEX `categorias_modalidade_id_nome_key`(`modalidade_id`, `nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inscricoes` (
    `id` VARCHAR(191) NOT NULL,
    `protocolo` VARCHAR(30) NOT NULL,
    `categoria_id` VARCHAR(191) NOT NULL,
    `nome_equipe` VARCHAR(150) NULL,
    `status` ENUM('PENDENTE_DOCUMENTOS', 'PENDENTE_ANALISE', 'PENDENTE_CORRECAO', 'CONFIRMADA', 'LISTA_DE_ESPERA', 'CANCELADA') NOT NULL DEFAULT 'PENDENTE_DOCUMENTOS',
    `posicao_fila_espera` INTEGER NULL,
    `check_in_presencial` BOOLEAN NOT NULL DEFAULT false,
    `aceite_termos_lgpd` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `inscricoes_protocolo_key`(`protocolo`),
    INDEX `inscricoes_categoria_id_status_posicao_fila_espera_idx`(`categoria_id`, `status`, `posicao_fila_espera`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integrantes_inscricao` (
    `id` VARCHAR(191) NOT NULL,
    `inscricao_id` VARCHAR(191) NOT NULL,
    `ordem` INTEGER NOT NULL DEFAULT 1,
    `nome_completo` VARCHAR(150) NOT NULL,
    `cpf` CHAR(11) NOT NULL,
    `data_nascimento` DATE NOT NULL,
    `telefone` VARCHAR(20) NOT NULL,
    `is_menor_idade` BOOLEAN NOT NULL DEFAULT false,
    `responsavel_nome` VARCHAR(150) NULL,
    `responsavel_cpf` CHAR(11) NULL,
    `responsavel_telefone` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `integrantes_inscricao_cpf_data_nascimento_idx`(`cpf`, `data_nascimento`),
    UNIQUE INDEX `integrantes_inscricao_inscricao_id_ordem_key`(`inscricao_id`, `ordem`),
    UNIQUE INDEX `integrantes_inscricao_inscricao_id_cpf_key`(`inscricao_id`, `cpf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documentos_integrante` (
    `id` VARCHAR(191) NOT NULL,
    `integrante_id` VARCHAR(191) NOT NULL,
    `tipo` ENUM('IDENTIDADE', 'COMPROVANTE_RESIDENCIA', 'TERMO_MENOR') NOT NULL,
    `caminho_arquivo` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `tamanho_bytes` INTEGER NOT NULL,
    `status` ENUM('PENDENTE', 'APROVADO', 'RECUSADO') NOT NULL DEFAULT 'PENDENTE',
    `motivo_recusa` VARCHAR(300) NULL,
    `avaliado_por_id` VARCHAR(36) NULL,
    `avaliado_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `documentos_integrante_status_idx`(`status`),
    UNIQUE INDEX `documentos_integrante_integrante_id_tipo_key`(`integrante_id`, `tipo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `categorias` ADD CONSTRAINT `categorias_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidades`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inscricoes` ADD CONSTRAINT `inscricoes_categoria_id_fkey` FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `integrantes_inscricao` ADD CONSTRAINT `integrantes_inscricao_inscricao_id_fkey` FOREIGN KEY (`inscricao_id`) REFERENCES `inscricoes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documentos_integrante` ADD CONSTRAINT `documentos_integrante_integrante_id_fkey` FOREIGN KEY (`integrante_id`) REFERENCES `integrantes_inscricao`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
