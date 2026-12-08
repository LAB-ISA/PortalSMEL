-- CreateTable
CREATE TABLE `turmas_documentos` (
    `turma_id` VARCHAR(191) NOT NULL,
    `tipo_id` VARCHAR(191) NOT NULL,
    `ordem` INTEGER NOT NULL,

    INDEX `turmas_documentos_tipo_id_idx`(`tipo_id`),
    PRIMARY KEY (`turma_id`, `tipo_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `matriculas` (
    `id` VARCHAR(191) NOT NULL,
    `protocolo` VARCHAR(30) NOT NULL,
    `turma_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `dependente_id` VARCHAR(191) NULL,
    `aluno_nome` VARCHAR(150) NOT NULL,
    `aluno_cpf` CHAR(11) NOT NULL,
    `aluno_nascimento` DATE NOT NULL,
    `status` ENUM('PENDENTE_DOCUMENTOS', 'EM_ANALISE', 'CONFIRMADA', 'LISTA_ESPERA', 'CANCELADA') NOT NULL,
    `prazo_em` DATETIME(3) NULL,
    `aviso_prazo_enviado_em` DATETIME(3) NULL,
    `fila_confirmar_ate` DATETIME(3) NULL,
    `motivo_cancelamento` VARCHAR(300) NULL,
    `cancelada_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `matriculas_protocolo_key`(`protocolo`),
    INDEX `matriculas_user_id_idx`(`user_id`),
    INDEX `matriculas_dependente_id_idx`(`dependente_id`),
    INDEX `matriculas_turma_id_status_created_at_idx`(`turma_id`, `status`, `created_at`),
    INDEX `matriculas_aluno_cpf_idx`(`aluno_cpf`),
    INDEX `matriculas_status_prazo_em_idx`(`status`, `prazo_em`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `matriculas_historico` (
    `id` VARCHAR(191) NOT NULL,
    `matricula_id` VARCHAR(191) NOT NULL,
    `tipo` VARCHAR(40) NOT NULL,
    `descricao` VARCHAR(300) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `matriculas_historico_matricula_id_created_at_idx`(`matricula_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `turmas_documentos` ADD CONSTRAINT `turmas_documentos_turma_id_fkey` FOREIGN KEY (`turma_id`) REFERENCES `turmas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `turmas_documentos` ADD CONSTRAINT `turmas_documentos_tipo_id_fkey` FOREIGN KEY (`tipo_id`) REFERENCES `tipos_documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matriculas` ADD CONSTRAINT `matriculas_turma_id_fkey` FOREIGN KEY (`turma_id`) REFERENCES `turmas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matriculas` ADD CONSTRAINT `matriculas_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matriculas` ADD CONSTRAINT `matriculas_dependente_id_fkey` FOREIGN KEY (`dependente_id`) REFERENCES `dependentes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matriculas_historico` ADD CONSTRAINT `matriculas_historico_matricula_id_fkey` FOREIGN KEY (`matricula_id`) REFERENCES `matriculas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

