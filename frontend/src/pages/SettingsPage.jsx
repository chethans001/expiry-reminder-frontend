import React, { useState, useEffect } from 'react';
import { notificationService } from '../services/notificationService';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Capacitor } from '@capacitor/core';
import {
  requestAndRegisterWebPush,
  disableWebPush,
  enableAndroidPush,
  disableAndroidPush,
  getAndroidNotificationStatus,
  isPlatformPushEnabled
} from '../utils/pushNotifications';
import {
  Settings,
  Bell,
  Smartphone,
  Globe,
  Mail,
  Moon,
  Sun,
  CheckCircle2,
  Save,
  Shield,
  Clock,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { user, updateUser } = useAuth();

  const isNative = Capacitor.isNativePlatform();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [togglingWebPush, setTogglingWebPush] = useState(false);
  const [togglingAndroidPush, setTogglingAndroidPush] = useState(false);
  const [webPushPerm, setWebPushPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [androidPerm, setAndroidPerm] = useState('unknown');
  const [webPushEnabled, setWebPushEnabled] = useState(() =>
    isPlatformPushEnabled('web', user?.id)
  );
  const [androidPushEnabled, setAndroidPushEnabled] = useState(() =>
    isPlatformPushEnabled('android', user?.id)
  );
  const [devicePushStatus, setDevicePushStatus] = useState({
    androidEnabled: false,
    androidDeviceCount: 0,
    webEnabled: false,
    webDeviceCount: 0
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [email, setEmail] = useState(user?.email || '');

  const [pref, setPref] = useState({
    emailNotifications: true,
    inAppNotifications: true,
    notify30Days: true,
    notify15Days: true,
    notify7Days: true,
    notify3Days: true,
    notify1Day: true,
    notifyOnExpiry: true,
    notifyAfterExpiry: true
  });

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    loadPreferences();
    if (isNative) {
      getAndroidNotificationStatus().then((st) => {
        setAndroidPerm(st.permission);
      });
    }
  }, [isNative]);

  useEffect(() => {
    setWebPushEnabled(isPlatformPushEnabled('web', user?.id));
    setAndroidPushEnabled(isPlatformPushEnabled('android', user?.id));
  }, [user?.id]);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      const res = await notificationService.getPreferences();
      if (res.success && res.preferences) {
        setPref(res.preferences);
      }
      if (res.devicePushStatus) {
        setDevicePushStatus(res.devicePushStatus);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (key) => {
    setPref((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setUpdatingEmail(true);
      setError('');
      setMessage('');
      try {
        const res = await authService.updateProfile({ email: cleanEmail });
        if (res.success && res.user) {
          updateUser(res.user);
        } else {
          updateUser({ email: cleanEmail });
        }
      } catch (apiErr) {
        if (apiErr.response?.data?.message) {
          throw new Error(apiErr.response.data.message);
        }
        updateUser({ email: cleanEmail });
      }
      setMessage('Notification email address updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update email address.');
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handleToggleWebPush = async () => {
    if (isNative) {
      setError('To enable or disable Website / Chrome notifications for your browser, please open the website in Chrome.');
      return;
    }

    try {
      setTogglingWebPush(true);
      setError('');
      setMessage('');
      if (webPushEnabled && webPushPerm === 'granted') {
        const res = await disableWebPush(user?.id);
        setWebPushEnabled(false);
        setMessage(res.message);
        loadPreferences();
      } else {
        const res = await requestAndRegisterWebPush(user?.id);
        if (typeof Notification !== 'undefined') {
          setWebPushPerm(Notification.permission);
        }
        if (res?.success) {
          setWebPushEnabled(true);
          setMessage(res.message || 'Website / Chrome notifications enabled!');
          loadPreferences();
        } else {
          setWebPushEnabled(false);
          setError(res?.message || 'Unable to enable Website / Chrome notifications.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to update Website / Chrome notifications.');
    } finally {
      setTogglingWebPush(false);
    }
  };

  const handleToggleAndroidPush = async () => {
    if (!isNative) {
      setError('To enable or disable Android App notifications for a phone, open Settings inside the Expiry Reminder Android app.');
      return;
    }

    try {
      setTogglingAndroidPush(true);
      setError('');
      setMessage('');
      if (androidPushEnabled && androidPerm === 'granted') {
        const res = await disableAndroidPush(user?.id);
        setAndroidPushEnabled(false);
        setMessage(res.message);
        loadPreferences();
      } else {
        const res = await enableAndroidPush(user?.id);
        const st = await getAndroidNotificationStatus();
        setAndroidPerm(st.permission);
        if (res?.success) {
          setAndroidPushEnabled(true);
          setMessage(res.message || 'Android App notifications enabled!');
          loadPreferences();
        } else {
          setAndroidPushEnabled(false);
          setError(res?.message || 'Unable to enable Android App notifications.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to update Android App notifications.');
    } finally {
      setTogglingAndroidPush(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      await notificationService.updatePreferences(pref);
      setMessage('Reminder preferences saved successfully!');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-7 h-7 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Settings className="w-5 h-5" />
            </span>
            <span>Settings &amp; Reminder Preferences</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Configure how and when you receive expiry notifications across devices
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Email Notification Settings Card */}
      <div className="glass-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-500" />
              <span>Email Notification Settings</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Expiry alerts (7 days, 3 days, 1 day before, and on expiry date) are sent here
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold w-fit ${
              pref.emailNotifications
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${pref.emailNotifications ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {pref.emailNotifications ? 'Email Notifications Enabled' : 'Email Notifications Disabled'}
          </span>
        </div>

        <form onSubmit={handleUpdateEmail} className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your-email@example.com"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={updatingEmail}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{updatingEmail ? 'Updating...' : 'Update Email'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Independent Android & Website/Chrome Push Notification Settings */}
      <div className="glass-card p-6 sm:p-8 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-500" />
            <span>Push Notification Devices</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control Android app and Chrome/website push notifications independently without affecting email reminders
          </p>
        </div>

        <div className="space-y-3">
          {/* A. Android App Notifications */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white/60 dark:bg-slate-900/40 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Android App Notifications
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isNative ? (
                  androidPerm === 'denied' ? (
                    <span className="text-rose-600 dark:text-rose-400 font-medium">
                      Blocked in Android settings — allow notifications in your phone&apos;s App Info
                    </span>
                  ) : androidPushEnabled && androidPerm === 'granted' ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Enabled on this Android device
                    </span>
                  ) : (
                    <span>Disabled on this Android device</span>
                  )
                ) : devicePushStatus.androidEnabled ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Active on {devicePushStatus.androidDeviceCount} Android device(s) — manage inside the Android app
                  </span>
                ) : (
                  <span>No Android device registered yet — enable inside the Android app</span>
                )}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isNative ? androidPushEnabled && androidPerm === 'granted' : devicePushStatus.androidEnabled}
              onClick={handleToggleAndroidPush}
              disabled={togglingAndroidPush}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                (isNative ? androidPushEnabled && androidPerm === 'granted' : devicePushStatus.androidEnabled)
                  ? 'bg-indigo-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                  (isNative ? androidPushEnabled && androidPerm === 'granted' : devicePushStatus.androidEnabled)
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* B. Website / Chrome Notifications */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white/60 dark:bg-slate-900/40 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Website / Chrome Notifications
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {!isNative ? (
                  webPushPerm === 'denied' ? (
                    <span className="text-rose-600 dark:text-rose-400 font-medium">
                      Blocked in browser settings — click the lock/tune icon in your browser address bar to allow
                    </span>
                  ) : webPushPerm === 'unsupported' ? (
                    <span>Browser push notifications are not supported in this browser</span>
                  ) : webPushEnabled && webPushPerm === 'granted' ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Enabled in this browser
                    </span>
                  ) : (
                    <span>Disabled in this browser</span>
                  )
                ) : devicePushStatus.webEnabled ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Active on {devicePushStatus.webDeviceCount} browser(s) — manage on the website in Chrome
                  </span>
                ) : (
                  <span>No browser registered yet — enable on the website in Chrome</span>
                )}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={!isNative ? webPushEnabled && webPushPerm === 'granted' : devicePushStatus.webEnabled}
              onClick={handleToggleWebPush}
              disabled={togglingWebPush || (!isNative && webPushPerm === 'unsupported')}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                (!isNative ? webPushEnabled && webPushPerm === 'granted' : devicePushStatus.webEnabled)
                  ? 'bg-indigo-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                  (!isNative ? webPushEnabled && webPushPerm === 'granted' : devicePushStatus.webEnabled)
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Theme Preference Card */}
      <div className="glass-card p-6 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
            <span>Application Theme</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Currently using {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          </p>
        </div>

        <button
          onClick={toggleTheme}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          Switch to {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </div>

      {/* Reminder Intervals Form */}
      <form onSubmit={handleSave} className="glass-card p-6 sm:p-8 space-y-6">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <span>Reminder Intervals</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select the countdown intervals at which you want notifications generated
          </p>
        </div>

        <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
          {/* 30 Days */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                30 Days Before Expiry
              </span>
              <span className="text-[11px] text-slate-400">
                Early notification for longer shelf-life items
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notify30Days}
              onChange={() => handleToggle('notify30Days')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* 15 Days */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                15 Days Before Expiry
              </span>
              <span className="text-[11px] text-slate-400">
                Two-week advance warning
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notify15Days}
              onChange={() => handleToggle('notify15Days')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* 7 Days */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                7 Days Before Expiry (1 Week)
              </span>
              <span className="text-[11px] text-slate-400">
                Standard grocery reminder
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notify7Days}
              onChange={() => handleToggle('notify7Days')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* 3 Days */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                3 Days Before Expiry
              </span>
              <span className="text-[11px] text-slate-400">
                Urgent reminder for fresh food & dairy
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notify3Days}
              onChange={() => handleToggle('notify3Days')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* 1 Day */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                1 Day Before Expiry (Tomorrow)
              </span>
              <span className="text-[11px] text-slate-400">
                Final reminder to use or consume item
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notify1Day}
              onChange={() => handleToggle('notify1Day')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* On Expiry Date */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                On Expiry Date
              </span>
              <span className="text-[11px] text-slate-400">
                Expires today alert
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notifyOnExpiry}
              onChange={() => handleToggle('notifyOnExpiry')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {/* After Expiry */}
          <div className="pt-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                After Expiry Alert
              </span>
              <span className="text-[11px] text-slate-400">
                Alerts when item has passed expiry date
              </span>
            </div>
            <input
              type="checkbox"
              checked={pref.notifyAfterExpiry}
              onChange={() => handleToggle('notifyAfterExpiry')}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Delivery Channels */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
            Notification Channels
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  In-App Notification Bell
                </span>
                <span className="text-[11px] text-slate-400">
                  Show badges and updates in your top bar
                </span>
              </div>
              <input
                type="checkbox"
                checked={pref.inAppNotifications}
                onChange={() => handleToggle('inAppNotifications')}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Email Reminders (Nodemailer)
                </span>
                <span className="text-[11px] text-slate-400">
                  Receive batched digest email alerts
                </span>
              </div>
              <input
                type="checkbox"
                checked={pref.emailNotifications}
                onChange={() => handleToggle('emailNotifications')}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 dark:shadow-none transition flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Preferences...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
