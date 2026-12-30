import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { reportService } from '../services/reportService';
import { productService } from '../services/productService';
import StatCard from '../components/common/StatCard';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import TodayOverview from '../components/dashboard/TodayOverview';
import CategoryBreakdown from '../components/dashboard/CategoryBreakdown';
import UrgentReminders from '../components/dashboard/UrgentReminders';
import ItemCard from '../components/items/ItemCard';
import { useNavigate } from 'react-router-dom';

const DistributionChart = lazy(() => import('../components/dashboard/DistributionChart'));
const ItemDetailsModal = lazy(() => import('../components/items/ItemDetailsModal'));
const QuickAddModal = lazy(() => import('../components/common/QuickAddModal'));
import {
  Package,
  ShieldCheck,
  Clock,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  Sparkles,
  RefreshCw
} from 'lucide-react';

function readDashboardCache(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`dashboard_cache_${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data ? parsed : null;
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const cachedEntry = readDashboardCache(user?.id);
  const [loading, setLoading] = useState(!cachedEntry?.data);
  const [revalidating, setRevalidating] = useState(false);
  const [isShowingCached, setIsShowingCached] = useState(Boolean(cachedEntry?.data));
  const [connectionStatus, setConnectionStatus] = useState('ready');
  const [data, setData] = useState(() => cachedEntry?.data || null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const abortControllerRef = useRef(null);
  const hasDataRef = useRef(Boolean(cachedEntry?.data));
  const mutationVersionRef = useRef(0);
  const prevUserIdRef = useRef(user?.id);

  const fetchDashboardData = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setRevalidating(true);
      if (!hasDataRef.current) {
        setLoading(true);
      }
      const startVersion = mutationVersionRef.current;
      const res = await reportService.getDashboardOverview(controller.signal);
      if (res?.success && !controller.signal.aborted) {
        if (mutationVersionRef.current !== startVersion) {
          // A newer user mutation occurred while this fetch was in-flight; avoid overwriting with stale data
          fetchDashboardData();
          return;
        }
        hasDataRef.current = true;
        setData(res);
        setIsShowingCached(false);
        setConnectionStatus('ready');
        if (user?.id) {
          try {
            localStorage.setItem(
              `dashboard_cache_${user.id}`,
              JSON.stringify({ data: res, cachedAt: Date.now() })
            );
          } catch {
            // ignore storage quota errors
          }
        }
      }
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') {
        return;
      }
      console.error('Error loading dashboard overview:', err);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRevalidating(false);
      }
    }
  }, [user?.id]);

  useEffect(() => {
    if (prevUserIdRef.current === user?.id) return;
    prevUserIdRef.current = user?.id;
    const nextCache = readDashboardCache(user?.id);
    if (nextCache?.data) {
      hasDataRef.current = true;
      setData(nextCache.data);
      setIsShowingCached(true);
      setLoading(false);
    } else {
      hasDataRef.current = false;
      setData(null);
      setIsShowingCached(false);
      setLoading(true);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchDashboardData();

    const handleItemAdded = () => {
      fetchDashboardData();
    };
    const handleConnectionStatus = (e) => {
      if (e?.detail?.status) {
        setConnectionStatus(e.detail.status);
      }
    };
    window.addEventListener('itemAdded', handleItemAdded);
    window.addEventListener('apiConnectionStatus', handleConnectionStatus);

    return () => {
      window.removeEventListener('itemAdded', handleItemAdded);
      window.removeEventListener('apiConnectionStatus', handleConnectionStatus);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchDashboardData]);

  const updateDashboardCache = (nextData) => {
    if (user?.id && nextData) {
      try {
        localStorage.setItem(
          `dashboard_cache_${user.id}`,
          JSON.stringify({ data: nextData, cachedAt: Date.now() })
        );
      } catch {
        // ignore storage quota errors
      }
    }
  };

  const handleToggleFavorite = async (id) => {
    try {
      const res = await productService.toggleFavorite(id);
      mutationVersionRef.current += 1;
      const nextFav = res?.isFavorite;
      setData((prev) => {
        if (!prev) return prev;
        const existingItem =
          prev.recentlyAdded?.find((it) => it.id === id) ||
          prev.upcomingReminders?.find((it) => it.id === id) ||
          prev.urgentAlerts?.find((it) => it.id === id);
        const resolvedFav = typeof nextFav === 'boolean' ? nextFav : !existingItem?.isFavorite;
        const favDelta = existingItem && existingItem.isFavorite !== resolvedFav ? (resolvedFav ? 1 : -1) : 0;
        const patchList = (list) =>
          Array.isArray(list)
            ? list.map((it) => (it.id === id ? { ...it, isFavorite: resolvedFav } : it))
            : list;
        const next = {
          ...prev,
          stats: prev.stats && favDelta !== 0
            ? { ...prev.stats, favoriteItems: Math.max(0, (prev.stats.favoriteItems || 0) + favDelta) }
            : prev.stats,
          recentlyAdded: patchList(prev.recentlyAdded),
          upcomingReminders: patchList(prev.upcomingReminders),
          urgentAlerts: patchList(prev.urgentAlerts)
        };
        updateDashboardCache(next);
        return next;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleUseItem = async (id) => {
    try {
      const res = await productService.useItem(id);
      mutationVersionRef.current += 1;
      const nextCount = res?.useCount;
      setData((prev) => {
        if (!prev) return prev;
        const patchList = (list) =>
          Array.isArray(list)
            ? list.map((it) =>
                it.id === id ? { ...it, useCount: typeof nextCount === 'number' ? nextCount : (it.useCount || 0) + 1 } : it
              )
            : list;
        const next = {
          ...prev,
          recentlyAdded: patchList(prev.recentlyAdded),
          upcomingReminders: patchList(prev.upcomingReminders),
          urgentAlerts: patchList(prev.urgentAlerts)
        };
        updateDashboardCache(next);
        return next;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    const deletedId = itemToDelete.id;
    try {
      setDeleting(true);
      await productService.deleteItem(deletedId);
      mutationVersionRef.current += 1;
      setItemToDelete(null);
      setData((prev) => {
        if (!prev) return prev;
        const filterList = (list) => (Array.isArray(list) ? list.filter((it) => it.id !== deletedId) : list);
        const next = {
          ...prev,
          stats: prev.stats
            ? { ...prev.stats, totalItems: Math.max(0, (prev.stats.totalItems || 1) - 1) }
            : prev.stats,
          recentlyAdded: filterList(prev.recentlyAdded),
          upcomingReminders: filterList(prev.upcomingReminders),
          urgentAlerts: filterList(prev.urgentAlerts)
        };
        updateDashboardCache(next);
        return next;
      });
      fetchDashboardData();
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-xs text-slate-500 font-medium">Loading your personal overview...</p>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {(connectionStatus === 'waking' || connectionStatus === 'offline' || (isShowingCached && revalidating)) && (
        <div className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>
              {connectionStatus === 'offline'
                ? 'Offline — showing last saved snapshot.'
                : connectionStatus === 'waking'
                  ? 'Waking up backend server — showing last saved snapshot...'
                  : 'Syncing latest dashboard data...'}
            </span>
          </div>
        </div>
      )}

      {/* 1. Welcome Message & Today's Overview */}
      <TodayOverview
        user={user}
        stats={stats}
        onQuickAdd={() => setIsQuickAddOpen(true)}
      />

      {/* 2. Key Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard
          title="Total Items"
          value={stats.totalItems || 0}
          subtitle="Household products"
          icon={Package}
          color="blue"
          className="col-span-2 lg:col-span-1"
          onClick={() => navigate('/items')}
        />
        <StatCard
          title="Safe Items"
          value={stats.safeItems || 0}
          subtitle="More than 30 days"
          icon={ShieldCheck}
          color="emerald"
          onClick={() => navigate('/items?status=safe')}
        />
        <StatCard
          title="Expiring Soon"
          value={stats.expiringSoon || 0}
          subtitle="1 to 30 days left"
          icon={Clock}
          color="amber"
          onClick={() => navigate('/expiring-soon')}
        />
        <StatCard
          title="Expiring Today"
          value={stats.expiringToday || 0}
          subtitle="Reaches expiry today"
          icon={AlertTriangle}
          color="orange"
          onClick={() => navigate('/items?status=today')}
        />
        <StatCard
          title="Expired Items"
          value={stats.expiredItems || 0}
          subtitle="Expiry has passed"
          icon={AlertCircle}
          color="rose"
          onClick={() => navigate('/expired')}
        />
      </div>

      {/* 3. Distribution Chart & Upcoming Reminders Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <UrgentReminders
          items={data?.upcomingReminders || []}
          onViewItem={(item) => setSelectedItem(item)}
        />
        <Suspense fallback={<div className="glass-card p-6 h-64 animate-pulse" />}>
          <DistributionChart distribution={data?.distribution || []} />
        </Suspense>
      </div>

      {/* 4. Category Overview */}
      <CategoryBreakdown categories={data?.categoryBreakdown || []} />

      {/* 5. Recently Added Items Section */}
      <div className="glass-card p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>Recently Added Items</span>
            </h3>
            <p className="text-xs text-slate-400">Your most recently tracked household products</p>
          </div>
          <button
            onClick={() => navigate('/items')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-0.5 shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {(!data?.recentlyAdded || data.recentlyAdded.length === 0) ? (
          <EmptyState
            icon={Package}
            title="No items tracked yet"
            description="Add your first grocery, medicine, or household product to start tracking expiry dates."
            actionLabel="Quick Add Item"
            onAction={() => setIsQuickAddOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.recentlyAdded.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onView={(item) => setSelectedItem(item)}
                onEdit={(item) => navigate(`/items/edit/${item.id}`)}
                onDelete={(item) => setItemToDelete(item)}
                onToggleFavorite={handleToggleFavorite}
                onUseItem={handleUseItem}
              />
            ))}
          </div>
        )}
      </div>

      {/* Item Details Modal */}
      {selectedItem && (
        <Suspense fallback={null}>
          <ItemDetailsModal
            isOpen={!!selectedItem}
            item={selectedItem}
            onClose={() => setSelectedItem(null)}
            onEdit={(item) => navigate(`/items/edit/${item.id}`)}
            onDelete={(item) => setItemToDelete(item)}
            onItemUpdated={fetchDashboardData}
          />
        </Suspense>
      )}

      {/* Quick Add Modal */}
      {isQuickAddOpen && (
        <Suspense fallback={null}>
          <QuickAddModal
            isOpen={isQuickAddOpen}
            onClose={() => setIsQuickAddOpen(false)}
            onItemAdded={fetchDashboardData}
          />
        </Suspense>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Move to Trash?"
        message={`Are you sure you want to move "${itemToDelete?.name}" to Trash? You can restore it anytime from the Trash page.`}
        confirmText="Move to Trash"
        variant="danger"
      />
    </div>
  );
}
