-- AlterTable
ALTER TABLE `modalidades` ADD COLUMN `tipo` VARCHAR(20) NOT NULL DEFAULT 'competicao';

-- Os aulões do Festival 2027 que já existiam antes desta coluna (o seed só define o tipo ao criar).
UPDATE `modalidades` m
JOIN `eventos` e ON e.`id` = m.`evento_id`
SET m.`tipo` = 'aulao'
WHERE e.`slug` = 'festival-de-verao-2027'
  AND m.`slug` IN (
    'crossfit-mitra', 'fitdance-mitra', 'funcional-monstros', 'welitinho', 'mitra',
    'crossfit-saquarema', 'danca-serio-coelho', 'crosstraining-mirante', 'danca-sandro-luiz'
  );
