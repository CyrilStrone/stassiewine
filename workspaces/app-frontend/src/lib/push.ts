import { del, post } from './api';

export type PushSupport = { supported: true } | { supported: false; reason: 'unsupported' | 'ios-install' };

export type PushErrorCode = 'unsupported' | 'ios-install' | 'denied' | 'failed';

export class PushError extends Error {
  code: PushErrorCode;

  constructor(code: PushErrorCode) {
    super(code);
    this.name = 'PushError';
    this.code = code;
  }
}

export interface PushClientState {
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  endpoint: string | null;
}

export interface PushStatusResponse {
  publicKey: string;
  subscriptions: number;
  emailConfigured: boolean;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || navStandalone;
}

export function getPushSupport(): PushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { supported: false, reason: 'unsupported' };
  }
  const hasApi = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIos() && !isStandalone()) return { supported: false, reason: 'ios-install' };
  if (!hasApi) return { supported: false, reason: 'unsupported' };
  return { supported: true };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  return registration;
}

export async function readPushState(): Promise<PushClientState> {
  const support = getPushSupport();
  if (!support.supported) {
    return { permission: 'unsupported', subscribed: false, endpoint: null };
  }
  let subscribed = false;
  let endpoint: string | null = null;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    subscribed = Boolean(subscription);
    endpoint = subscription?.endpoint ?? null;
  } catch {
    // ignore: browser may restrict PushManager in private mode
  }
  return { permission: Notification.permission, subscribed, endpoint };
}

export async function enablePush(publicKey: string): Promise<void> {
  const support = getPushSupport();
  if (!support.supported) {
    throw new PushError(support.reason);
  }
  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') {
    throw new PushError(permission === 'denied' ? 'denied' : 'failed');
  }
  try {
    const registration = await ensureServiceWorker();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new PushError('failed');
    }
    await post('/api/push/subscriptions', {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    });
  } catch (error) {
    if (error instanceof PushError) throw error;
    if (Notification.permission === 'denied') throw new PushError('denied');
    throw new PushError('failed');
  }
}

export async function disablePush(): Promise<void> {
  let browserUnsubscribed = false;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = registration ? await registration.pushManager.getSubscription() : null;
      if (subscription) {
        await subscription.unsubscribe();
      }
      browserUnsubscribed = true;
    } catch {
      browserUnsubscribed = false;
    }
  }
  try {
    await del('/api/push/subscriptions', {});
  } catch (error) {
    if (!browserUnsubscribed) throw error;
  }
}
