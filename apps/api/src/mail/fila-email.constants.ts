/** Espera antes de cada nova tentativa de um e-mail que falhou (5 min, 15 min, 1 h, 3 h, 12 h). Depois, desiste. */
export const ESPERAS_MINUTOS = [5, 15, 60, 180, 720] as const;

/** Tempo de reserva de um e-mail enquanto um processo tenta enviá-lo (evita envio em dobro). */
export const RESERVA_MINUTOS = 10;
