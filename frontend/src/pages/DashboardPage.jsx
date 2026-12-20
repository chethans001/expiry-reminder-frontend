import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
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

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await reportService.getDashboardOverview();
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Error loading dashboard overview:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    // Auto-refresh dashboard counts when items are added from BottomNav, Navbar, or other modals
    const handleItemAdded = () => {
      fetchDashboardData();
    };
    window.addEventListener('itemAdded', handleItemAdded);

    return () => {
      window.removeEventListener('itemAdded', handleItemAdded);
    };
  }, [fetchDashboardData]);

  const handleToggleFavorite = async (id) => {
    try {
      await productService.toggleFavorite(id);
      fetchDashboardData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUseItem = async (id) => {
    try {
      await productService.useItem(id);
      fetchDashboardData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      setDeleting(true);
      await productService.deleteItem(itemToDelete.id);
      setItemToDelete(null);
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
