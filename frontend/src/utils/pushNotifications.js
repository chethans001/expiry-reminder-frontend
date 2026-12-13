import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { notificationService } from '../services/notificationService';

function cleanEnv(val) {
  if (!val || typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function getFirebaseWebConfig() {
  const apiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
  const projectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || 'expiry-reminder-992c4';
  const authDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
  const storageBucket = cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
  const messagingSenderId = cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const appId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);
  const vapidKey = cleanEnv(import.meta.env.VITE_FIREBASE_VAPID_KEY);

  if (!apiKey || !projectId || !messagingSenderId || !appId || !vapidKey) {
    return null;
  }

  return {
    firebaseConfig: {
      apiKey,
      authDomain,
      projectId,
      storageBucket,
      messagingSenderId,
      appId
    },
    vapidKey
  };
}

async function initWebPushNotifications() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return () => {};
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return () => {};
  }

  const webConfig = getFirebaseWebConfig();
  if (!webConfig) {
    return () => {};
  }

  let unsubscribeOnMessage = () => {};

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      return () => {};
    }

    const { firebaseConfig, vapidKey } = webConfig;
    const swUrl = `/firebase-messaging-sw.js?config=${encodeURIComponent(JSON.stringify(firebaseConfig))}`;
    const registration = await navigator.serviceWorker.register(swUrl);
    await navigator.serviceWorker.ready;

    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    const messaging = getMessaging(app);

    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration
    });

    if (token) {
      localStorage.setItem('fcm_web_token', token);
      try {
        await notificationService.registerDeviceToken(token, 'web');
      } catch (err) {
        console.warn('Failed to register web FCM token with backend:', err?.message || err);
      }
      window.dispatchEvent(new CustomEvent('fcmTokenRegistered', { detail: { registered: true, platform: 'web' } }));
    }

    unsubscribeOnMessage = onMessage(messaging, (payload) => {
      window.dispatchEvent(new CustomEvent('pushNotificationReceived', { detail: payload }));
      if (Notification.permission === 'granted' && payload?.notification?.title) {
        try {
          new Notification(payload.notification.title, {
            body: payload.notification.body || '',
            icon: '/favicon.svg'
          });
        } catch {
          // ignore if Notification constructor is blocked in current context
        }
      }
    });
  } catch (err) {
    console.warn('Web push notification setup skipped:', err?.message || err);
  }

  return () => {
    try {
      unsubscribeOnMessage();
    } catch {
      // ignore cleanup error
    }
  };
}

/**
 * Initializes push notifications for native Android (Capacitor) or web browsers (FCM Web Push).
 */
export async function initPushNotifications() {
  if (!Capacitor.isNativePlatform()) {
    return initWebPushNotifications();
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
      window.dispatchEvent(new CustomEvent('fcmTokenRegistered', { detail: { registered: true, platform: 'android' } }));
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
