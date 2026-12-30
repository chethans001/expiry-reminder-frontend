import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import { initPushNotifications } from './utils/pushNotifications';

// Core Components
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import BottomNav from './components/common/BottomNav';
import AppLogo from './components/common/AppLogo';
import ErrorBoundary from './components/common/ErrorBoundary';

// Core Pages (eagerly loaded for instant first-screen & dashboard render)
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

// Lazy-loaded Secondary Pages & Modals
const QuickAddModal = lazy(() => import('./components/common/QuickAddModal'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const MyItemsPage = lazy(() => import('./pages/MyItemsPage'));
const AddEditItemPage = lazy(() => import('./pages/AddEditItemPage'));
const ItemDetailsPage = lazy(() => import('./pages/ItemDetailsPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const ExpiringSoonPage = lazy(() => import('./pages/ExpiringSoonPage'));
const ExpiredItemsPage = lazy(() => import('./pages/ExpiredItemsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const TrashPage = lazy(() => import('./pages/TrashPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 px-4">
      <AppLogo className="w-12 h-12 shadow-md animate-pulse" rounded="rounded-2xl" />
      <p className="text-xs text-slate-400 font-medium">Loading...</p>
    </div>
  );
}

// Protected App Layout
function AppLayout() {
  const { isAuthenticated, loading, user } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    const handleNotificationTap = (event) => {
      const detail = event?.detail || {};
      const data = detail?.notification?.data || detail?.notification?.extra || detail?.data || {};
      const productId = data?.productId;
      if (productId && String(productId).trim()) {
        navigate(`/items/${String(productId).trim()}`);
      } else {
        navigate('/notifications');
      }
    };
    window.addEventListener('pushNotificationActionPerformed', handleNotificationTap);
    return () => {
      window.removeEventListener('pushNotificationActionPerformed', handleNotificationTap);
    };
  }, [navigate]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let cleanup = () => {};
    let cancelled = false;

    const timerId = setTimeout(() => {
      initPushNotifications(user?.id).then((fn) => {
        if (cancelled) {
          fn();
        } else {
          cleanup = fn;
        }
      });
    }, 1500);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      cleanup();
    };
  }, [isAuthenticated, user?.id]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-900 px-4">
        <AppLogo className="w-14 h-14 shadow-lg animate-pulse" rounded="rounded-2xl" />
        <div className="text-center">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Expiry Reminder</p>
          <p className="text-xs text-slate-400 mt-0.5">Loading your items...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100">
      <Navbar
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-full overflow-hidden">
          <Outlet context={{ openQuickAdd: () => setQuickAddOpen(true) }} />
        </main>
      </div>

      <BottomNav onOpenQuickAdd={() => setQuickAddOpen(true)} />

      {quickAddOpen && (
        <Suspense fallback={null}>
          <QuickAddModal
            isOpen={quickAddOpen}
            onClose={() => setQuickAddOpen(false)}
            onItemAdded={() => {
              // Dispatches custom event to reload active views
              window.dispatchEvent(new Event('itemAdded'));
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Protected User Dashboard Routes */}
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/items" element={<MyItemsPage />} />
                  <Route path="/items/new" element={<AddEditItemPage />} />
                  <Route path="/items/edit/:id" element={<AddEditItemPage />} />
                  <Route path="/items/:id" element={<ItemDetailsPage />} />
                  <Route path="/categories" element={<CategoriesPage />} />
                  <Route path="/expiring-soon" element={<ExpiringSoonPage />} />
                  <Route path="/expired" element={<ExpiredItemsPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/trash" element={<TrashPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>

                {/* Catch-all redirect */}
                <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
