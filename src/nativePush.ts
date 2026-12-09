/**
 * Push nativo (APNs) para la app de iPhone empaquetada con Capacitor.
 * En la web instalada se usa web push (pushNotifications.ts); aquí solo corre dentro de la app nativa.
 */
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

const SUBSCRIBE_URL =
  (import.meta.env.VITE_PUSH_SUBSCRIPTION_URL as string | undefined) ||
  'https://splitme-waiter-push.krikodium.workers.dev/api/push-subscribe';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

let listening = false;
let currentWaiterId: string | null = null;

/** Pide permiso, registra el dispositivo en APNs y guarda el token del mesero en el backend. */
export async function registerNativePush(waiterId: string): Promise<void> {
  if (!isNativeApp() || !waiterId) return;
  currentWaiterId = waiterId;

  if (!listening) {
    listening = true;
    await PushNotifications.addListener('registration', async ({ value }) => {
      if (!currentWaiterId) return;
      try {
        await fetch(SUBSCRIBE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: { type: 'apns', token: value }, waiter_id: currentWaiterId }),
        });
      } catch (e) {
        console.warn('[Push nativo] No se pudo guardar el token:', e);
      }
    });
    await PushNotifications.addListener('registrationError', (err) => {
      console.warn('[Push nativo] Error de registro:', err);
    });
    // Al tocar la notificación se abre la app en la mesa/pedido indicado
    await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
      const d = (notification.data || {}) as { orderId?: string; batchId?: string; tableNumber?: string | number };
      if (d.orderId) {
        window.dispatchEvent(new CustomEvent('native-push-open', { detail: d }));
      }
    });
  }

  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === 'prompt') perm = await PushNotifications.requestPermissions();
  if (perm.receive !== 'granted') return;
  await PushNotifications.register();
}
