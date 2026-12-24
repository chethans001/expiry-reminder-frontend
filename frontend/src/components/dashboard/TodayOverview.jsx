import React from 'react';
import { Capacitor } from '@capacitor/core';
import { getGreeting } from '../../utils/dateUtils';
import { Plus, Calendar, Download } from 'lucide-react';

export default function TodayOverview({ user, stats, onQuickAdd }) {
  const greeting = getGreeting();
  const userName = user?.name ? user.name.split(' ')[0] : 'there';

  return (
    <div className="animate-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white p-5 sm:p-8 shadow-xl shadow-indigo-200/70 dark:shadow-none ring-1 ring-white/15">
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] sm:text-xs font-semibold tracking-wide text-blue-50 mb-3">
            <Calendar className="w-3.5 h-3.5" />
            <span>Today, {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">
            {greeting}, {userName}!
          </h1>
          <p className="text-indigo-100 text-xs sm:text-sm mt-1.5 max-w-xl leading-relaxed">
            {stats?.expiringToday > 0 ? (
              <span className="font-semibold text-amber-300">
                ⚠️ You have {stats.expiringToday} item(s) expiring today!
              </span>
            ) : stats?.expiringSoon > 0 ? (
              <span>You have {stats.expiringSoon} upcoming item(s) expiring soon. Here is your personal overview.</span>
            ) : (
              <span>All your household items and medicines are safe! Nothing expiring urgently.</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!Capacitor.isNativePlatform() && (
            <a
              href="https://github.com/chethans001/expiry-reminder-frontend/releases/download/v1.0.0/Expire-reminder.apk"
              download="Expire-reminder.apk"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-bold text-xs shadow-lg shadow-black/10 transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Download Android App</span>
            </a>
          )}
          <button
            onClick={onQuickAdd}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-indigo-700 font-bold text-xs shadow-lg shadow-black/10 hover:bg-indigo-50 transition active:scale-95"
          >
            <Plus className="w-4 h-4 text-indigo-600" />
            <span>Quick Add Item</span>
          </button>
        </div>
      </div>

      {/* Decorative gradient glow circles */}
      <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-purple-400/20 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-indigo-400/20 blur-2xl pointer-events-none" />
    </div>
  );
}
