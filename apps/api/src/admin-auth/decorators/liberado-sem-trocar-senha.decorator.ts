import { SetMetadata } from '@nestjs/common';

export const LIBERADO_SEM_TROCAR_SENHA = 'liberadoSemTrocarSenha';

/**
 * Rota do painel que continua aberta para quem ainda precisa trocar a senha provisória (o perfil e a própria troca).
 * Todas as outras respondem 403 `TROCAR_SENHA` até a troca.
 */
export const LiberadoSemTrocarSenha = () => SetMetadata(LIBERADO_SEM_TROCAR_SENHA, true);
