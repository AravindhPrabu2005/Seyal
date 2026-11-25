import { api } from '../api';

/**
 * Convert a base64 string to a Uint8Array for applicationServerKey
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Register this device with the backend Web Push service
 * Allows notifications to alert this phone even when the PWA is completely closed!
 */
export async function registerPushSubscription() {
  if (typeof window === 'undefined') return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('[Push] ServiceWorker or PushManager not supported in this browser.');
    return false;
  }

  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration) {
      console.warn('[Push] ServiceWorker registration not ready.');
      return false;
    }

    // 1. Fetch backend VAPID public key
    const res = await api.getVapidPublicKey().catch(() => null);
    if (!res || !res.publicKey) {
      console.warn('[Push] Unable to retrieve VAPID public key from backend.');
      return false;
    }

    const applicationServerKey = urlBase64ToUint8Array(res.publicKey);

    // 2. Check for existing subscription or create new
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      try {
        await api.subscribePush(subscription.toJSON());
        console.log('[Push] Existing device push subscription refreshed on server.');
        return true;
      } catch (e) {
        console.warn('[Push] Existing subscription refresh failed, renewing:', e.message);
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    // 3. Send subscription to backend server
    if (subscription) {
      await api.subscribePush(subscription.toJSON());
      console.log('[Push] Device successfully subscribed to background Web Push alerts!');
      return true;
    }
  } catch (err) {
    console.warn('[Push] Failed to register push subscription:', err);
    return false;
  }
  return false;
}

/**
 * Unregister this device from Web Push
 */
export async function unregisterPushSubscription() {
  if (typeof window === 'undefined') return false;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await api.unsubscribePush(subscription.endpoint).catch(() => {});
      await subscription.unsubscribe();
      console.log('[Push] Unsubscribed from Web Push alerts.');
      return true;
    }
  } catch (err) {
    console.warn('[Push] Failed to unsubscribe:', err);
  }
  return false;
}
