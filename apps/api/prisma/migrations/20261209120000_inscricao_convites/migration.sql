-- Modelo novo de inscrição (etapa 3). Sem produção ainda: as inscrições de teste do modelo antigo são apagadas.
DELETE FROM `documentos_inscricao`;
DELETE FROM `integrantes_inscricao`;
DELETE FROM `inscricoes`;

-- DropForeignKey
ALTER TABLE `documentos_inscricao` DROP FOREIGN KEY `documentos_inscricao_inscricao_id_fkey`;

-- DropForeignKey
ALTER TABLE `documentos_inscricao` DROP FOREIGN KEY `documentos_inscricao_integrante_id_fkey`;

-- DropForeignKey
ALTER TABLE `documentos_inscricao` DROP FOREIGN KEY `documentos_inscricao_avaliado_por_id_fkey`;

-- DropIndex
DROP INDEX `documentos_pessoa_dono_chave_tipo_id_key` ON `documentos_pessoa`;

-- AlterTable
ALTER TABLE `inscricoes` DROP COLUMN `aceite_termos_lgpd`,
    DROP COLUMN `representante_cpf`,
    DROP COLUMN `representante_telefone`,
    ADD COLUMN `aceite_imagem` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `aviso_prazo_enviado_em` DATETIME(3) NULL,
    ADD COLUMN `convite_token` VARCHAR(64) NULL,
    ADD COLUMN `emergencia_nome` VARCHAR(150) NULL,
    ADD COLUMN `emergencia_telefone` VARCHAR(20) NULL,
    ADD COLUMN `fila_confirmar_ate` DATETIME(3) NULL,
    ADD COLUMN `prazo_em` DATETIME(3) NULL,
    MODIFY `status` ENUM('AGUARDANDO_EQUIPE', 'AGUARDANDO_AUTORIZACAO', 'PENDENTE_DOCUMENTOS', 'EM_ANALISE', 'CONFIRMADA', 'LISTA_ESPERA', 'RECUSADA', 'CANCELADA') NOT NULL;

-- AlterTable
ALTER TABLE `integrantes_inscricao` DROP COLUMN `email_contato`,
    DROP COLUMN `endereco`,
    DROP COLUMN `is_menor_idade`,
    DROP COLUMN `telefone_contato`,
    ADD COLUMN `autorizacao_token_hash` VARCHAR(64) NULL,
    ADD COLUMN `autorizado_em` DATETIME(3) NULL,
    ADD COLUMN `camiseta` VARCHAR(4) NULL,
    ADD COLUMN `dependente_id` VARCHAR(191) NULL,
    ADD COLUMN `eh_responsavel` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `responsavel_email` VARCHAR(180) NULL,
    ADD COLUMN `responsavel_parentesco` VARCHAR(40) NULL,
    ADD COLUMN `situacao` ENUM('CONFIRMADO', 'AGUARDANDO_AUTORIZACAO') NOT NULL,
    ADD COLUMN `user_id` VARCHAR(191) NULL,
    ALTER COLUMN `ordem` DROP DEFAULT;

-- AlterTable
ALTER TABLE `documentos_pessoa` ADD COLUMN `cpf_avulso` CHAR(11) NULL,
    ADD COLUMN `escopo` VARCHAR(50) NOT NULL DEFAULT 'PERFIL';

-- DropTable
DROP TABLE `documentos_inscricao`;

-- CreateTable
CREATE TABLE `inscricoes_historico` (
    `id` VARCHAR(191) NOT NULL,
    `inscricao_id` VARCHAR(191) NOT NULL,
    `tipo` VARCHAR(40) NOT NULL,
    `descricao` VARCHAR(300) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inscricoes_historico_inscricao_id_created_at_idx`(`inscricao_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `inscricoes_convite_token_key` ON `inscricoes`(`convite_token`);

-- CreateIndex
CREATE INDEX `inscricoes_status_prazo_em_idx` ON `inscricoes`(`status`, `prazo_em`);

-- CreateIndex
CREATE UNIQUE INDEX `integrantes_inscricao_autorizacao_token_hash_key` ON `integrantes_inscricao`(`autorizacao_token_hash`);

-- CreateIndex
CREATE INDEX `integrantes_inscricao_user_id_idx` ON `integrantes_inscricao`(`user_id`);

-- CreateIndex
CREATE INDEX `integrantes_inscricao_dependente_id_idx` ON `integrantes_inscricao`(`dependente_id`);

-- CreateIndex
CREATE UNIQUE INDEX `documentos_pessoa_dono_chave_tipo_id_escopo_key` ON `documentos_pessoa`(`dono_chave`, `tipo_id`, `escopo`);

-- AddForeignKey
ALTER TABLE `integrantes_inscricao` ADD CONSTRAINT `integrantes_inscricao_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `integrantes_inscricao` ADD CONSTRAINT `integrantes_inscricao_dependente_id_fkey` FOREIGN KEY (`dependente_id`) REFERENCES `dependentes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inscricoes_historico` ADD CONSTRAINT `inscricoes_historico_inscricao_id_fkey` FOREIGN KEY (`inscricao_id`) REFERENCES `inscricoes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

