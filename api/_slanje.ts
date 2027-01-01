import { createECDH, createHmac, timingSafeEqual } from 'node:crypto';
import { sendNotification } from 'web-push';
import { prijavi } from './_greske.js';

/**
 * Sending push messages. The private key lives only in Vercel's settings (VAPID_PRIVATE_KEY); its public half is in
 * the app (VITE_VAPID_PUBLIC_KEY in .env) and worked out here from the private one. A message goes to the push service of the phone's maker, encrypted for that one phone.
 */
export interface Pretplata { endpoint: string; keys: { p256dh: string; auth: string } }

/** The push services browsers really use. Without this list anyone could make this server call any address. */
const SERVISI = [/^fcm\.googleapis\.com$/, /^web\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function provjeriPretplatu(x: unknown): Pretplata | null {
  const p = x as Partial<Pretplata> | null;
  if (!p || typeof p.endpoint !== 'string' || p.endpoint.length > 1000) return null;
  const { p256dh, auth } = p.keys ?? {};
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !/^[\w-]{80,100}=*$/.test(p256dh) || !/^[\w-]{16,40}=*$/.test(auth)) return null;
  let url: URL;
  try {
    url = new URL(p.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port || url.username || !SERVISI.some((s) => s.test(url.hostname))) return null;
  return { endpoint: url.href, keys: { p256dh, auth } };
}

export function kljucevi(): { subject: string; publicKey: string; privateKey: string } | null {
  const tajni = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!tajni) return null;
  const k = createECDH('prime256v1');
  k.setPrivateKey(Buffer.from(tajni, 'base64url'));
  return { subject: 'https://musculus-psi.vercel.app', publicKey: k.getPublicKey().toString('base64url'), privateKey: tajni };
}

/** The password the database uses to ask for reminders: made from the private key, so there is only one secret to keep. */
export const lozinkaPodsjetnika = (tajni: string) => createHmac('sha256', tajni).update('musculus-podsjetnici').digest('hex');

export function istaLozinka(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** One line in the server's log that can be searched by its fields. Never an address of a phone, a network or a text. */
export const zapisi = (sto: string, podaci: Record<string, string | number>): void => console.warn(JSON.stringify({ sto, ...podaci }));

/**
 * Null when the push service took it, otherwise its answer, like "410" or "400 BadJwtToken". No Topic header: Apple reads
 * it as base64 and turned "odmor" away, and a newer notification replaces the older one by its tag anyway.
 */
export async function posalji(p: Pretplata, poruka: object, ttl: number): Promise<string | null> {
  const vapidDetails = kljucevi();
  if (!vapidDetails) return 'no key';
  try {
    await sendNotification(p, JSON.stringify(poruka), { vapidDetails, TTL: ttl, urgency: 'high', timeout: 10_000 });
    return null;
  } catch (e) {
    // 404 and 410 are phones that turned notifications off or removed the app: nothing to fix here.
    const { statusCode, body } = e as { statusCode?: number; body?: string };
    const razlog = [statusCode ?? 'network', /"reason"\s*:\s*"(\w{1,40})"/.exec(body ?? '')?.[1]].filter(Boolean).join(' ');
    const servis = new URL(p.endpoint).hostname;
    zapisi('push', { razlog, servis });
    if (statusCode !== 404 && statusCode !== 410) prijavi('push', `${servis}: ${razlog}`);
    return razlog;
  }
}
