import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../context/AuthContext';
import AppLogo from '../components/common/AppLogo';
import {
  Clock,
  ShieldCheck,
  Bell,
  Calendar,
  Sparkles,
  ArrowRight,
  CheckCircle,
  Download
} from 'lucide-react';

export default function LandingPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const isNative = Capacitor.isNativePlatform();
  const hasSavedToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('expiry_token'));

  if (authLoading && hasSavedToken) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-900 px-4 pt-safe">
        <AppLogo className="w-16 h-16 shadow-lg animate-pulse" rounded="rounded-2xl" />
        <div className="text-center">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Expiry Reminder</p>
          <p className="text-xs text-slate-400 mt-0.5">Restoring your session...</p>
        </div>
      </div>
    );
  }

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  if (isNative && !authLoading && !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 selection:bg-indigo-500 selection:text-white">
      {/* Header Navigation */}
      <header className="sticky top-0 z-40 glass-panel border-b border-slate-200/60 dark:border-slate-800 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AppLogo className="w-11 h-11 sm:w-12 sm:h-12 shadow-md" />
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">
              Expiry<span className="text-indigo-600 dark:text-indigo-400">Reminder</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-200 dark:shadow-none transition"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 animate-fade-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300 text-xs font-semibold mb-6 shadow-xs animate-in fade-in">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Designed Exclusively for Personal &amp; Family Everyday Life</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight max-w-4xl mx-auto leading-tight">
            Never let your <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">groceries &amp; medicines</span> expire forgotten.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            A beautiful personal productivity app to keep track of everyday food, dairy, pantry staples, cosmetics, and essential medicines with timely, smart reminders.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 max-w-2xl mx-auto">
            <Link
              to="/register"
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 dark:shadow-none transition flex items-center justify-center gap-1.5"
            >
              <span>Create Free Account</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs transition flex items-center justify-center"
            >
              <span>Sign In</span>
            </Link>
            {!isNative && (
              <a
                href="https://github.com/chethans001/expiry-reminder-frontend/releases/download/v1.0.0/Expire-reminder.apk"
                download="Expire-reminder.apk"
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Android App</span>
              </a>
            )}
          </div>

          {/* Value Props Row */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Smart Expiry Badges &amp; Countdown</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Personal Storage Locations</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Automated Daily Email &amp; In-App Alerts</span>
            </div>
          </div>
        </div>

        {/* Ambient Gradient Blobs */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-gradient-to-tr from-indigo-200/40 via-purple-200/40 to-pink-200/20 dark:from-indigo-900/20 dark:via-purple-900/20 blur-3xl rounded-full pointer-events-none -z-0" />
      </section>

      {/* Feature Grid */}
      <section className="py-16 bg-white dark:bg-slate-850 dark:bg-slate-800/50 border-y border-slate-200/60 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Everything you need for household peace of mind
            </h2>
            <p className="text-slate-500 text-sm mt-2">
              Simple, modern, and built strictly for home users without confusing inventory bloat.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-card p-6">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center mb-4">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                Smart Expiry Countdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Automatically calculates remaining days. Highlights items that are safe (&gt;30d), expiring soon (1-30d), expiring today, or expired.
              </p>
            </div>

            <div className="glass-card p-6">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center mb-4">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                Interactive Expiry Calendar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Browse month by month. See exactly which groceries, medicines, or snacks are expiring on any given day at a glance.
              </p>
            </div>

            <div className="glass-card p-6">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mb-4">
                <Bell className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                Custom Personal Reminders
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Choose when you want alerts: 30 days, 15 days, 7 days, 3 days, 1 day, or on the expiry day with duplicate prevention.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 border-t border-slate-200/60 dark:border-slate-800">
        <p>© 2026 Expiry Reminder. Built for everyday personal &amp; family wellbeing.</p>
      </footer>
    </div>
  );
}
