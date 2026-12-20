import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { notificationService } from '../services/notificationService';

let webRegistrationInFlight = null;
let webTokenRegisteredInSession = false;
let webMessageUnsubscribe = null;

function cleanEnv(val) {
  if (!val || typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

export function getFirebaseWebConfigStatus() {
  const apiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
  const projectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || 'expiry-reminder-992c4';
  const authDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
  const storageBucket = cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
  const messagingSenderId = cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const appId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);
  const vapidKey = cleanEnv(import.meta.env.VITE_FIREBASE_VAPID_KEY);

  const missingEnvVars = [];
  if (!apiKey) missingEnvVars.push('VITE_FIREBASE_API_KEY');
  if (!projectId) missingEnvVars.push('VITE_FIREBASE_PROJECT_ID');
  if (!messagingSenderId) missingEnvVars.push('VITE_FIREBASE_MESSAGING_SENDER_ID');
  if (!appId) missingEnvVars.push('VITE_FIREBASE_APP_ID');
  if (!vapidKey) missingEnvVars.push('VITE_FIREBASE_VAPID_KEY');

  if (missingEnvVars.length > 0) {
    return { valid: false, missingEnvVars, config: null };
  }

  return {
    valid: true,
    missingEnvVars: [],
    config: {
      firebaseConfig: {
        apiKey,
        authDomain,
        projectId,
        storageBucket,
        messagingSenderId,
        appId
      },
      vapidKey
    }
  };
}

async function registerWebPushTokenInternal({ requestPermission = true } = {}) {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    const msg = 'Browser does not support Notifications or Service Workers.';
    console.warn('[WebPush]', msg);
    return { success: false, message: msg };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    const msg = 'Firebase Messaging is not supported in this browser.';
    console.warn('[WebPush]', msg);
    return { success: false, message: msg };
  }

  const configStatus = getFirebaseWebConfigStatus();
  if (!configStatus.valid) {
    const msg = `Missing Firebase configuration: ${configStatus.missingEnvVars.join(', ')}`;
    console.error('[WebPush]', msg);
    return { success: false, message: msg };
  }

  let permission = Notification.permission;
  console.info(`[WebPush] Current Notification.permission: ${permission}`);

  if (permission === 'default' && requestPermission) {
    try {
      permission = await Notification.requestPermission();
      console.info(`[WebPush] Notification.requestPermission() result: ${permission}`);
    } catch (permErr) {
      const msg = `Permission request failed: ${permErr?.message || permErr}`;
      console.error('[WebPush]', msg);
      return { success: false, permission, message: msg };
    }
  }

  if (permission !== 'granted') {
    const msg =
      permission === 'denied'
        ? 'Browser notifications are blocked. Please allow notifications in browser site settings.'
        : 'Notification permission has not been granted yet.';
    console.info('[WebPush]', msg);
    return { success: false, permission, message: msg };
  }

  if (webTokenRegisteredInSession) {
    return { success: true, permission, message: 'Browser push notifications are enabled.' };
  }

  if (webRegistrationInFlight) {
    return webRegistrationInFlight;
  }

  webRegistrationInFlight = (async () => {
    try {
      const { firebaseConfig, vapidKey } = configStatus.config;
      const swUrl = `/firebase-messaging-sw.js?config=${encodeURIComponent(JSON.stringify(firebaseConfig))}`;

      console.info('[WebPush] Registering service worker...');
      const registration = await navigator.serviceWorker.register(swUrl);
      await navigator.serviceWorker.ready;
      console.info('[WebPush] Service worker is ready.');

      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      const messaging = getMessaging(app);

      console.info('[WebPush] Requesting FCM web token...');
      const token = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: registration
      });

      if (!token) {
        const msg = 'Firebase getToken() returned an empty token.';
        console.error('[WebPush]', msg);
        return { success: false, permission, message: msg };
      }

      console.info('[WebPush] Browser FCM token generated. Registering with backend...');
      localStorage.setItem('fcm_web_token', token);

      try {
        await notificationService.registerDeviceToken(token, 'web');
      } catch (apiErr) {
        const msg = apiErr?.response?.data?.message || apiErr?.message || 'Backend device registration failed.';
        console.error('[WebPush] Backend registration failed:', msg);
        return { success: false, permission, message: `Backend registration failed: ${msg}` };
      }

      webTokenRegisteredInSession = true;
      console.info('[WebPush] Backend device registration succeeded (platform=web).');
      window.dispatchEvent(new CustomEvent('fcmTokenRegistered', { detail: { registered: true, platform: 'web' } }));

      if (!webMessageUnsubscribe) {
        webMessageUnsubscribe = onMessage(messaging, (payload) => {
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
      }

      return { success: true, permission, message: 'Browser push notifications enabled!' };
    } catch (err) {
      const msg = err?.message || 'Web push initialization failed.';
      console.error('[WebPush] Initialization error:', msg);
      return { success: false, permission, message: msg };
    } finally {
      webRegistrationInFlight = null;
    }
  })();

  return webRegistrationInFlight;
}

/**
 * Triggered from a user click (e.g. Settings button) to request permission & register web push.
 */
export async function requestAndRegisterWebPush() {
  if (Capacitor.isNativePlatform()) {
    return { success: false, message: 'Use Android app notification settings on native devices.' };
  }
  return registerWebPushTokenInternal({ requestPermission: true });
}

async function initWebPushNotifications() {
  await registerWebPushTokenInternal({ requestPermission: true });

  const handleVisibilityChange = () => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      !webTokenRegisteredInSession
    ) {
      registerWebPushTokenInternal({ requestPermission: false });
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (webMessageUnsubscribe) {
      try {
        webMessageUnsubscribe();
      } catch {
        // ignore cleanup error
      }
      webMessageUnsubscribe = null;
    }
  };
}

const recentForegroundChimes = new Map();

function playForegroundReminderChime(notification) {
  try {
    const key = notification?.id || `${notification?.title || ''}:${notification?.body || ''}`;
    const now = Date.now();
    const lastPlayed = recentForegroundChimes.get(key) || 0;
    if (now - lastPlayed < 4000) {
      return;
    }
    recentForegroundChimes.set(key, now);

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playNote = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };
    playNote(1046.5, 0, 0.25);
    playNote(1318.5, 0.14, 0.45);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore audio context errors when device/webview restricts autoplay
  }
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
    try {
      await PushNotifications.createChannel({
        id: 'expiry_reminders_v2',
        name: 'Expiry Reminders',
        description: 'Alerts for expiring soon, expiring today, and expired products',
        importance: 4,
        sound: 'expiry_reminder_tone',
        vibration: true
      });
    } catch (channelErr) {
      console.warn('Could not create Android notification channel:', channelErr?.message || channelErr);
    }

    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === 'prompt' || permStatus.receive === 'prompt-with-rationale') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      console.warn('Push notification permission was not granted.');
      return () => {};
    }

    try {
      const localPerm = await LocalNotifications.checkPermissions();
      if (localPerm.display === 'prompt' || localPerm.display === 'prompt-with-rationale') {
        await LocalNotifications.requestPermissions();
      }
    } catch (localPermErr) {
      console.warn('Local notification permission check skipped:', localPermErr?.message || localPermErr);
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

    const recvHandle = await PushNotifications.addListener('pushNotificationReceived', async (notification) => {
      const title = notification?.title || notification?.data?.title || 'Expiry Reminder';
      const body = notification?.body || notification?.data?.body || 'You have an item expiry update.';
      const dedupeKey = `${notification?.id || ''}:${title}:${body}`;
      const now = Date.now();
      const lastShown = recentForegroundChimes.get(dedupeKey) || 0;

      window.dispatchEvent(new CustomEvent('pushNotificationReceived', { detail: notification }));

      if (now - lastShown < 5000) {
        return;
      }
      recentForegroundChimes.set(dedupeKey, now);

      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor((Date.now() % 2000000000) + Math.floor(Math.random() * 1000)),
              title,
              body,
              channelId: 'expiry_reminders_v2',
              smallIcon: 'ic_stat_notification',
              sound: 'expiry_reminder_tone.wav',
              extra: notification?.data || {}
            }
          ]
        });
      } catch (localErr) {
        console.warn('Foreground local notification fallback:', localErr?.message || localErr);
        playForegroundReminderChime(notification);
      }
    });
    listenerHandles.push(recvHandle);

    const actionHandle = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      window.dispatchEvent(new CustomEvent('pushNotificationActionPerformed', { detail: action }));
    });
    listenerHandles.push(actionHandle);

    const localActionHandle = await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      window.dispatchEvent(new CustomEvent('pushNotificationActionPerformed', { detail: action }));
    });
    listenerHandles.push(localActionHandle);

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
