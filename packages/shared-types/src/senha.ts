/**
 * Regra única de senha nova (cadastro, convite, redefinição, gestor e troca de senha do painel), igual no site e na API.
 */
export const SENHA_MIN = 8;
export const SENHA_MAX = 100;

/** Senhas que passam na regra de letras e números, mas estão nas listas de vazamentos e são as primeiras tentadas. */
const SENHAS_COMUNS = new Set([
  'senha123', 'senha1234', 'senha12345', 'senha123456', 'minhasenha1', 'minhasenha123', 'mudar123', 'mudar1234',
  'trocar123', 'teste123', 'teste1234', 'admin123', 'admin1234', 'abc12345', 'abcd1234', 'abc123456', 'a1234567',
  'a12345678', '1234567a', '12345678a', '123456789a', 'password1', 'password123', 'qwerty123', 'qwerty1234',
  'qwe12345', '1q2w3e4r', '1q2w3e4r5t', 'q1w2e3r4', 'q1w2e3r4t5', 'iloveyou1', 'brasil123', 'brasil2026',
  'brasil2027', 'saquarema1', 'saquarema123', 'flamengo1', 'flamengo123', 'vasco123', 'botafogo1', 'fluminense1',
  'palmeiras1', 'corinthians1', 'futebol123', 'surf1234', 'praia123', 'prefeitura1', 'prefeitura123',
]);

/** Texto do erro da senha, ou null quando ela serve. */
export function problemaDaSenha(senha: string): string | null {
  if (senha.length > SENHA_MAX) return `A senha deve ter no máximo ${SENHA_MAX} caracteres.`;
  if (senha.length < SENHA_MIN || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    return `A senha precisa ter ${SENHA_MIN} caracteres ou mais, com letras e números.`;
  }
  if (SENHAS_COMUNS.has(senha.toLowerCase())) return 'Essa senha é muito comum. Escolha outra, mais difícil de adivinhar.';
  return null;
}
