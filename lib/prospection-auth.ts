/**
 * Auth factice pour l'espace /prospection : un seul compte, défini par
 * PROSPECTION_EMAIL et PROSPECTION_PASSWORD (variables d'env, pas de base).
 *
 * Le cookie de session est un jeton signé (HMAC-SHA256, clé = le mot de passe)
 * avec une date d'expiration. Changer le mot de passe invalide donc toutes les
 * sessions. Web Crypto uniquement : utilisable dans proxy.ts et les routes API.
 */

export const SESSION_COOKIE = "prospection_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function getCredentials(): { email: string; password: string } | null {
  const email = process.env.PROSPECTION_EMAIL?.trim().toLowerCase();
  const password = process.env.PROSPECTION_PASSWORD;
  if (!email || !password) return null;
  return { email, password };
}

async function sign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Comparaison en temps constant de deux chaînes de même longueur (signatures hex). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkCredentials(email: string, password: string): Promise<boolean> {
  const credentials = getCredentials();
  if (!credentials) return false; // variables absentes : on refuse tout

  // On compare des HMAC (longueur fixe) pour ne pas fuiter la longueur ni le contenu.
  const [givenEmail, expectedEmail, givenPassword, expectedPassword] = await Promise.all([
    sign(credentials.password, email.trim().toLowerCase()),
    sign(credentials.password, credentials.email),
    sign(credentials.password, password),
    sign(credentials.password, credentials.password),
  ]);
  const emailOk = safeEqual(givenEmail, expectedEmail);
  const passwordOk = safeEqual(givenPassword, expectedPassword);
  return emailOk && passwordOk;
}

export async function createSessionToken(): Promise<string | null> {
  const credentials = getCredentials();
  if (!credentials) return null;
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const signature = await sign(credentials.password, `${credentials.email}|${expiresAt}`);
  return `${expiresAt}.${signature}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const credentials = getCredentials();
  if (!credentials || !token) return false;

  const [expiresAtRaw, signature] = token.split(".");
  const expiresAt = Number(expiresAtRaw);
  if (!signature || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;

  const expected = await sign(credentials.password, `${credentials.email}|${expiresAt}`);
  return safeEqual(signature, expected);
}
