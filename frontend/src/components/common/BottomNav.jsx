import React from 'react';
import { NavLink } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { LayoutDashboard, Package, Plus, Bell, Settings } from 'lucide-react';

export default function BottomNav({ onOpenQuickAdd }) {
  const { unreadCount } = useNotifications();

  const navLinkClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-xl transition-all active:scale-95 ${
      isActive
        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-panel border-t border-slate-200/80 dark:border-slate-800 pb-safe"
    >
      <div className="max-w-lg mx-auto px-2 h-16 flex items-center justify-around">
        <NavLink to="/dashboard" className={navLinkClass}>
          {({ isActive }) => (
            <>
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-indigo-50 dark:bg-indigo-950/60' : ''
                }`}
              >
                <LayoutDashboard className="w-5 h-5" />
              </span>
              <span className="text-[11px] leading-none">Home</span>
            </>
          )}
        </NavLink>

        <NavLink to="/items" className={navLinkClass}>
          {({ isActive }) => (
            <>
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-indigo-50 dark:bg-indigo-950/60' : ''
                }`}
              >
                <Package className="w-5 h-5" />
              </span>
              <span className="text-[11px] leading-none">Items</span>
            </>
          )}
        </NavLink>

        <div className="flex flex-col items-center justify-center -mt-4">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Quick Add Item"
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/30 flex items-center justify-center active:scale-90 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
          <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 mt-1 leading-none">
            Add
          </span>
        </div>

        <NavLink to="/notifications" className={navLinkClass}>
          {({ isActive }) => (
            <>
              <span
                className={`relative px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-indigo-50 dark:bg-indigo-950/60' : ''
                }`}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] leading-none">Alerts</span>
            </>
          )}
        </NavLink>

        <NavLink to="/settings" className={navLinkClass}>
          {({ isActive }) => (
            <>
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-indigo-50 dark:bg-indigo-950/60' : ''
                }`}
              >
                <Settings className="w-5 h-5" />
              </span>
              <span className="text-[11px] leading-none">Settings</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
