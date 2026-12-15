-- CreateTable
CREATE TABLE `tokens_revogados` (
    `jti` VARCHAR(36) NOT NULL,
    `expira_em` DATETIME(3) NOT NULL,

    INDEX `tokens_revogados_expira_em_idx`(`expira_em`),
    PRIMARY KEY (`jti`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
