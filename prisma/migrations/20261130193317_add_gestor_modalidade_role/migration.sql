-- AlterTable
ALTER TABLE `modalidades` ADD COLUMN `coordenador_id` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `users` MODIFY `role` ENUM('ADMIN', 'GESTOR_MODALIDADE') NOT NULL DEFAULT 'GESTOR_MODALIDADE';

-- CreateIndex
CREATE INDEX `modalidades_coordenador_id_idx` ON `modalidades`(`coordenador_id`);

-- AddForeignKey
ALTER TABLE `modalidades` ADD CONSTRAINT `modalidades_coordenador_id_fkey` FOREIGN KEY (`coordenador_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
