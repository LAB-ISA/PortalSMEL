-- O comprovante vale para outras modalidades além da natação: tira "em natação" do nome.
-- Só renomeia se o nome ainda for o original (um nome editado no painel é mantido). O slug continua o mesmo.
UPDATE `tipos_documento`
SET `nome` = 'Comprovante de habilidade'
WHERE `slug` = 'comprovante-natacao' AND `nome` = 'Comprovante de habilidade em natação';
