import { read, write } from './storage';

/**
 * Local demo accounts. There is no server, so this keeps workspaces apart on one browser;
 * it is not a substitute for real authentication. Passwords are stored only as a salted hash.
 */
interface Account { email: string; salt: string; hash: string }

/** Shown openly on the sign-in page. It opens the fictional bakery and protects nothing. */
export const DEMO_LOGIN = { email: 'demo@kashif.test', password: 'Kashif2026' };
export const isDemoLogin = (email: string, password: string) => norm(email) === DEMO_LOGIN.email && password === DEMO_LOGIN.password;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), (x) => x.toString(16).padStart(2, '0')).join('');
async function hashOf(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200_000 }, key, 256));
}
const all = () => read<Account[]>('accounts') ?? [];
const norm = (e: string) => e.trim().toLowerCase();
export const accountId = (email: string) => norm(email);
export const accountExists = (email: string) => all().some((a) => a.email === norm(email));

export async function setPassword(email: string, password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const next = { email: norm(email), salt, hash: await hashOf(password, salt) };
  write('accounts', [...all().filter((a) => a.email !== next.email), next]);
}
export async function checkPassword(email: string, password: string) {
  const a = all().find((x) => x.email === norm(email));
  return !!a && a.hash === (await hashOf(password, a.salt));
}
