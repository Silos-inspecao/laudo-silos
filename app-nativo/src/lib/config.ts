/* Banco online: o mesmo Supabase do app web. */
export const SB_URL = 'https://bmqxvphngtrjjzvhlshq.supabase.co';
export const SB_KEY = 'sb_publishable_yPzLSjKlFpxFxmVmbiiSsA_Q3puXC-k';

/**
 * Modo teste: lê o banco oficial, mas nunca grava nele (como o /teste/ do app web).
 * Inspeções, fotos e trocas de senha ficam só no celular.
 * Mude para false quando o app nativo for liberado para uso real.
 */
export const MODO_TESTE = true;

/* Inspeções criadas antes disso foram zeradas no app web e são ignoradas. */
export const RESET_EPOCH = 1796902555126;
export const SENHA0 = '123456';
