-- CreateTable
CREATE TABLE `eventos` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `edicao` VARCHAR(20) NOT NULL,
    `resumo` VARCHAR(300) NOT NULL,
    `periodo` VARCHAR(120) NOT NULL,
    `local` VARCHAR(200) NOT NULL,
    `data_inicio` DATE NOT NULL,
    `data_fim` DATE NOT NULL,
    `destaque` BOOLEAN NOT NULL DEFAULT false,
    `publicado` BOOLEAN NOT NULL DEFAULT true,
    `imagem` VARCHAR(100) NULL,
    `imagem_descricao` VARCHAR(160) NULL,
    `cor_principal` VARCHAR(7) NULL,
    `cor_texto` VARCHAR(7) NULL,
    `logo` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `eventos_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Festival de Verão 2027, com o id fixo que o seed também usa
INSERT INTO `eventos` (`id`, `slug`, `nome`, `edicao`, `resumo`, `periodo`, `local`, `data_inicio`, `data_fim`,
    `destaque`, `publicado`, `cor_principal`, `cor_texto`, `logo`, `created_at`, `updated_at`)
VALUES ('00000000-0000-4000-8000-000000002027', 'festival-de-verao-2027', 'Festival de Verão Saquarema', '2027',
    'Provas de praia e de lagoa em janeiro e fevereiro, com inscrição gratuita em todas as modalidades.',
    '10 de janeiro a 8 de fevereiro de 2027', 'Praias de Saquarema, RJ', '2027-01-10', '2027-02-08',
    true, true, '#ec1270', '#ffffff', '/marca/logo-festival.png', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3));

-- DropIndex
DROP INDEX `categorias_slug_key` ON `categorias`;

-- DropIndex
DROP INDEX `modalidades_nome_key` ON `modalidades`;

-- DropIndex
DROP INDEX `modalidades_slug_key` ON `modalidades`;

-- AlterTable: tamanho_equipe vira atletas_min/atletas_max (as categorias que já existem mantêm o tamanho fixo)
ALTER TABLE `categorias` ADD COLUMN `atletas_max` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `atletas_min` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `descricao` VARCHAR(200) NULL,
    ADD COLUMN `genero` ENUM('MASCULINO', 'FEMININO', 'MISTO', 'LIVRE') NOT NULL DEFAULT 'LIVRE';

UPDATE `categorias` SET `atletas_min` = `tamanho_equipe`, `atletas_max` = `tamanho_equipe`;

ALTER TABLE `categorias` DROP COLUMN `tamanho_equipe`;

-- AlterTable: as modalidades que já existem passam a ser do Festival 2027, com a aparência padrão
ALTER TABLE `modalidades` ADD COLUMN `cor` VARCHAR(20) NOT NULL DEFAULT 'turquesa',
    ADD COLUMN `data_prova` DATE NULL,
    ADD COLUMN `evento_id` VARCHAR(191) NOT NULL DEFAULT '00000000-0000-4000-8000-000000002027',
    ADD COLUMN `icone` VARCHAR(30) NOT NULL DEFAULT 'bola',
    ADD COLUMN `pictograma` VARCHAR(30) NULL;

ALTER TABLE `modalidades` ALTER COLUMN `cor` DROP DEFAULT,
    ALTER COLUMN `evento_id` DROP DEFAULT,
    ALTER COLUMN `icone` DROP DEFAULT;

-- Dia da prova a partir do resumo de data ("10/01", "17/01 e 18/01"...), todas na edição 2027
UPDATE `modalidades`
SET `data_prova` = STR_TO_DATE(CONCAT(LEFT(`data_resumo`, 5), '/2027'), '%d/%m/%Y')
WHERE `data_resumo` REGEXP '^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])';

-- CreateTable
CREATE TABLE `modalidades_documentos` (
    `modalidade_id` VARCHAR(191) NOT NULL,
    `tipo_id` VARCHAR(191) NOT NULL,
    `ordem` INTEGER NOT NULL,

    INDEX `modalidades_documentos_tipo_id_idx`(`tipo_id`),
    PRIMARY KEY (`modalidade_id`, `tipo_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `projetos` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `nome` VARCHAR(150) NOT NULL,
    `resumo` VARCHAR(300) NOT NULL,
    `descricao` TEXT NOT NULL,
    `publico` VARCHAR(150) NOT NULL,
    `responsavel` VARCHAR(150) NOT NULL,
    `contato_whatsapp` VARCHAR(30) NOT NULL,
    `icone` VARCHAR(30) NOT NULL,
    `imagem` VARCHAR(100) NULL,
    `imagem_descricao` VARCHAR(160) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `projetos_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `turmas` (
    `id` VARCHAR(191) NOT NULL,
    `projeto_id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `dias_semana` JSON NOT NULL,
    `horario` VARCHAR(60) NOT NULL,
    `local` VARCHAR(200) NOT NULL,
    `faixa_etaria` VARCHAR(60) NOT NULL,
    `idade_minima` INTEGER NULL,
    `idade_maxima` INTEGER NULL,
    `vagas` INTEGER NOT NULL,
    `matriculas_abertas` BOOLEAN NOT NULL DEFAULT true,
    `ordem` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `turmas_projeto_id_idx`(`projeto_id`),
    UNIQUE INDEX `turmas_projeto_id_nome_key`(`projeto_id`, `nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `noticias` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `data` DATE NOT NULL,
    `resumo` VARCHAR(300) NOT NULL,
    `corpo` TEXT NOT NULL,
    `imagem` VARCHAR(100) NULL,
    `imagem_descricao` VARCHAR(160) NULL,
    `evento_id` VARCHAR(191) NULL,
    `publicada` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `noticias_slug_key`(`slug`),
    INDEX `noticias_evento_id_idx`(`evento_id`),
    INDEX `noticias_publicada_data_idx`(`publicada`, `data`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resultados` (
    `id` VARCHAR(191) NOT NULL,
    `categoria_id` VARCHAR(191) NOT NULL,
    `classificacao` JSON NOT NULL,
    `grupos` JSON NULL,
    `mata_mata` JSON NULL,
    `publicado` BOOLEAN NOT NULL DEFAULT false,
    `atualizado_por_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `resultados_categoria_id_key`(`categoria_id`),
    INDEX `resultados_atualizado_por_id_idx`(`atualizado_por_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fotos_capa` (
    `chave` VARCHAR(30) NOT NULL,
    `arquivo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(160) NOT NULL,

    PRIMARY KEY (`chave`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `configuracoes` (
    `chave` VARCHAR(60) NOT NULL,
    `valor` TEXT NOT NULL,

    PRIMARY KEY (`chave`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `categorias_modalidade_id_slug_key` ON `categorias`(`modalidade_id`, `slug`);

-- CreateIndex
CREATE UNIQUE INDEX `modalidades_evento_id_nome_key` ON `modalidades`(`evento_id`, `nome`);

-- CreateIndex
CREATE UNIQUE INDEX `modalidades_evento_id_slug_key` ON `modalidades`(`evento_id`, `slug`);

-- AddForeignKey
ALTER TABLE `modalidades` ADD CONSTRAINT `modalidades_evento_id_fkey` FOREIGN KEY (`evento_id`) REFERENCES `eventos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `modalidades_documentos` ADD CONSTRAINT `modalidades_documentos_modalidade_id_fkey` FOREIGN KEY (`modalidade_id`) REFERENCES `modalidades`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `modalidades_documentos` ADD CONSTRAINT `modalidades_documentos_tipo_id_fkey` FOREIGN KEY (`tipo_id`) REFERENCES `tipos_documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `turmas` ADD CONSTRAINT `turmas_projeto_id_fkey` FOREIGN KEY (`projeto_id`) REFERENCES `projetos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `noticias` ADD CONSTRAINT `noticias_evento_id_fkey` FOREIGN KEY (`evento_id`) REFERENCES `eventos`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resultados` ADD CONSTRAINT `resultados_categoria_id_fkey` FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resultados` ADD CONSTRAINT `resultados_atualizado_por_id_fkey` FOREIGN KEY (`atualizado_por_id`) REFERENCES `admin_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Documentos exigidos das modalidades que já existem (os mesmos que o seed liga ao Festival)
INSERT INTO `modalidades_documentos` (`modalidade_id`, `tipo_id`, `ordem`)
SELECT m.`id`, t.`id`, CASE t.`slug` WHEN 'identidade' THEN 1 WHEN 'atestado-medico' THEN 2 ELSE 3 END
FROM `modalidades` m
CROSS JOIN `tipos_documento` t
WHERE t.`slug` IN ('identidade', 'atestado-medico', 'termo-responsabilidade');
