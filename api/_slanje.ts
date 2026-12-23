import { createECDH, createHmac, timingSafeEqual } from 'node:crypto';
import { sendNotification } from 'web-push';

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

/** True when the push service took it; false when this phone is no longer reachable or the service refused. */
export async function posalji(p: Pretplata, poruka: object, ttl: number, tema: string): Promise<boolean> {
  const vapidDetails = kljucevi();
  if (!vapidDetails) return false;
  try {
    await sendNotification(p, JSON.stringify(poruka), { vapidDetails, TTL: ttl, urgency: 'high', topic: tema, timeout: 10_000 });
    return true;
  } catch (e) {
    // 404 and 410 are phones that turned notifications off or removed the app: nothing to fix here.
    console.warn('push', (e as { statusCode?: number }).statusCode ?? 'network');
    return false;
  }
}
