import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { notificationService } from '../services/notificationService';

/**
 * Initializes native Android FCM push notifications via Capacitor.
 * No-ops on web browsers so website behavior remains completely unchanged.
 */
export async function initPushNotifications() {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const listenerHandles = [];

  try {
    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      console.warn('Push notification permission was not granted.');
      return () => {};
    }

    const regHandle = await PushNotifications.addListener('registration', async (token) => {
      if (token?.value) {
        localStorage.setItem('fcm_token', token.value);
        try {
          await notificationService.registerDeviceToken(token.value, Capacitor.getPlatform());
        } catch (err) {
          console.warn('Failed to register FCM token with backend:', err?.message || err);
        }
      }
      window.dispatchEvent(new CustomEvent('fcmTokenRegistered', { detail: { registered: true } }));
    });
    listenerHandles.push(regHandle);

    const errHandle = await PushNotifications.addListener('registrationError', (err) => {
      console.error('Push notification registration error:', err?.error || err);
    });
    listenerHandles.push(errHandle);

    const recvHandle = await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      window.dispatchEvent(new CustomEvent('pushNotificationReceived', { detail: notification }));
    });
    listenerHandles.push(recvHandle);

    const actionHandle = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      window.dispatchEvent(new CustomEvent('pushNotificationActionPerformed', { detail: action }));
    });
    listenerHandles.push(actionHandle);

    await PushNotifications.register();
  } catch (err) {
    console.warn('Push notification setup skipped:', err?.message || err);
  }

  return () => {
    listenerHandles.forEach((handle) => {
      try {
        handle.remove();
      } catch {
        // ignore cleanup error
      }
    });
  };
}
