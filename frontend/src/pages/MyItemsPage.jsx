import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { productService } from '../services/productService';
import { categoryService } from '../services/categoryService';
import ItemCard from '../components/items/ItemCard';
import ItemRow from '../components/items/ItemRow';
import ItemDetailsModal from '../components/items/ItemDetailsModal';
import QuickAddModal from '../components/common/QuickAddModal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  RefreshCw,
  Tag,
  MapPin,
  Clock,
  Sparkles,
  X
} from 'lucide-react';

const COMMON_LOCATIONS = [
  'All',
  'Personal Care Shelf',
  'Kitchen',
  'Refrigerator',
  'Freezer',
  'Bathroom',
  'Bedroom',
  'Medicine Cabinet',
  'Storage Room',
  'Pantry'
];

const PAGE_SIZE = 30;

export default function MyItemsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);

  const isDefaultFilter =
    !queryParams.get('search') &&
    !queryParams.get('category') &&
    (!queryParams.get('location') || queryParams.get('location') === 'All') &&
    (!queryParams.get('status') || queryParams.get('status') === 'all');

  const cacheKey = user?.id ? `products_cache_${user.id}` : null;
  let initialCache = null;
  if (isDefaultFilter && cacheKey) {
    try {
      const raw = localStorage.getItem(cacheKey);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed?.items)) {
        initialCache = parsed;
      }
    } catch {
      initialCache = null;
    }
  }

  const [items, setItems] = useState(() => initialCache?.items || []);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(() => !initialCache?.items?.length);
  const [revalidating, setRevalidating] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(() => initialCache?.totalCount || 0);
  const [hasMore, setHasMore] = useState(() => Boolean(initialCache?.hasMore));
  const abortControllerRef = useRef(null);
  const hasItemsRef = useRef(Boolean(initialCache?.items?.length));
  const mutationVersionRef = useRef(0);
  const prevUserIdRef = useRef(user?.id);

  // Filters state
  const [search, setSearch] = useState(queryParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(queryParams.get('category') || '');
  const [selectedLocation, setSelectedLocation] = useState(queryParams.get('location') || 'All');
  const [selectedStatus, setSelectedStatus] = useState(queryParams.get('status') || 'all');
  const [sortBy, setSortBy] = useState('expiryAsc');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  // Modals
  const [selectedItem, setSelectedItem] = useState(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await categoryService.getCategories();
      if (res.success) setCategories(res.categories);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const persistDefaultCache = useCallback((nextItems, nextTotalCount, nextHasMore) => {
    if (
      !cacheKey ||
      search.trim() ||
      selectedCategory ||
      selectedLocation !== 'All' ||
      selectedStatus !== 'all' ||
      sortBy !== 'expiryAsc'
    ) {
      return;
    }
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ items: nextItems, totalCount: nextTotalCount, hasMore: Boolean(nextHasMore), cachedAt: Date.now() })
      );
    } catch {
      // ignore quota errors
    }
  }, [cacheKey, search, selectedCategory, selectedLocation, selectedStatus, sortBy]);

  const loadItems = useCallback(async (appendOffset = 0) => {
    const isAppend = appendOffset > 0;
    if (!isAppend && abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    if (!isAppend) {
      abortControllerRef.current = controller;
    }

    try {
      if (isAppend) {
        setLoadingMore(true);
      } else {
        setRevalidating(true);
        if (!hasItemsRef.current) setLoading(true);
      }

      const params = {
        search: search.trim() || undefined,
        category: selectedCategory || undefined,
        location: selectedLocation !== 'All' ? selectedLocation : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        sort: sortBy,
        limit: PAGE_SIZE,
        offset: appendOffset
      };
      const startVersion = mutationVersionRef.current;
      const res = await productService.getItems(params, controller.signal);
      if (res.success && !controller.signal.aborted) {
        if (!isAppend && mutationVersionRef.current !== startVersion) {
          loadItems(0);
          return;
        }
        const fetched = res.items || [];
        const nextTotal = res.totalCount ?? fetched.length;
        const nextHasMore = Boolean(res.hasMore);
        hasItemsRef.current = fetched.length > 0;
        if (isAppend) {
          setItems((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...prev, ...fetched.filter((item) => !seen.has(item.id))];
          });
        } else {
          setItems(fetched);
          persistDefaultCache(fetched, nextTotal, nextHasMore);
        }
        setTotalCount(nextTotal);
        setHasMore(nextHasMore);
      }
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      console.error(err);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRevalidating(false);
        setLoadingMore(false);
      }
    }
  }, [search, selectedCategory, selectedLocation, selectedStatus, sortBy, persistDefaultCache]);

  // Reset/restore per-user cache safely only when user account changes
  useEffect(() => {
    if (prevUserIdRef.current === user?.id) return;
    prevUserIdRef.current = user?.id;
    if (!user?.id) {
      hasItemsRef.current = false;
      setItems([]);
      setTotalCount(0);
      setHasMore(false);
      return;
    }
    if (isDefaultFilter && cacheKey) {
      try {
        const raw = localStorage.getItem(cacheKey);
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed?.items)) {
          hasItemsRef.current = parsed.items.length > 0;
          setItems(parsed.items);
          setTotalCount(parsed.totalCount ?? parsed.items.length);
          setHasMore(Boolean(parsed.hasMore));
          setLoading(false);
          return;
        }
      } catch {
        // ignore parse errors
      }
    }
    hasItemsRef.current = false;
    setItems([]);
  }, [user?.id, cacheKey, isDefaultFilter]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const delayMs = search.trim() ? 180 : 0;
    const timer = setTimeout(() => {
      loadItems(0);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [loadItems, search]);

  useEffect(() => {
    const handleItemAdded = () => loadItems(0);
    window.addEventListener('itemAdded', handleItemAdded);
    return () => window.removeEventListener('itemAdded', handleItemAdded);
  }, [loadItems]);

  const handleToggleFavorite = async (id) => {
    try {
      const res = await productService.toggleFavorite(id);
      mutationVersionRef.current += 1;
      const nextFav = res?.isFavorite;
      setItems((prev) => {
        const updated = prev.map((it) =>
          it.id === id ? { ...it, isFavorite: typeof nextFav === 'boolean' ? nextFav : !it.isFavorite } : it
        );
        persistDefaultCache(updated, totalCount, hasMore);
        return updated;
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
      setItems((prev) => {
        const updated = prev.map((it) =>
          it.id === id ? { ...it, useCount: typeof nextCount === 'number' ? nextCount : (it.useCount || 0) + 1 } : it
        );
        persistDefaultCache(updated, totalCount, hasMore);
        return updated;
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
      const nextTotal = Math.max(0, totalCount - 1);
      setTotalCount(nextTotal);
      setItems((prev) => {
        const updated = prev.filter((it) => it.id !== deletedId);
        hasItemsRef.current = updated.length > 0;
        persistDefaultCache(updated, nextTotal, hasMore);
        return updated;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedLocation('All');
    setSelectedStatus('all');
    setSortBy('expiryAsc');
  };

  return (
    <div className="space-y-6">
      {/* Header with Title and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            My Household Items
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
            <span>Tracking {totalCount} product(s) in your home</span>
            {revalidating && items.length > 0 && (
              <span className="inline-flex items-center gap-1 text-indigo-500">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>Syncing...</span>
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsQuickAddOpen(true)}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold text-xs hover:bg-indigo-100 transition flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>Quick Add</span>
          </button>
          <Link
            to="/items/new"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm shadow-indigo-200 dark:shadow-none transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar Panel */}
      <div className="glass-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search products by name, brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 p-0.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          {/* Storage Location Filter */}
          <div className="relative">
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Storage Locations</option>
              {COMMON_LOCATIONS.filter((l) => l !== 'All').map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Expiry Statuses</option>
              <option value="safe">Safe (More than 30d)</option>
              <option value="soon">Expiring Soon (1-30d)</option>
              <option value="today">Expiring Today</option>
              <option value="expired">Expired</option>
            </select>
            <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>
        </div>

        {/* Quick Category Chips */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                !selectedCategory
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(String(c.id))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  String(selectedCategory) === String(c.id)
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Sort & View Mode Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
            >
              <option value="expiryAsc">Earliest Expiry</option>
              <option value="expiryDesc">Latest Expiry</option>
              <option value="nameAsc">Name (A-Z)</option>
              <option value="nameDesc">Name (Z-A)</option>
              <option value="newest">Recently Added</option>
              <option value="frequent">Frequently Used</option>
            </select>
            {(search || selectedCategory || selectedLocation !== 'All' || selectedStatus !== 'all') && (
              <button
                onClick={resetFilters}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold ml-2"
              >
                Clear Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Grid Cards View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Compact List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Items Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-7 h-7 text-indigo-500 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No household items found"
          description="Try adjusting your search filters or add a new item to your pantry."
          actionLabel="Add Item Now"
          onAction={() => setIsQuickAddOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((item) => (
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
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <ItemRow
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

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {items.length} of {totalCount} items
            </p>
            {hasMore && (
              <button
                type="button"
                onClick={() => loadItems(items.length)}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-2 disabled:opacity-50"
              >
                {loadingMore && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{loadingMore ? 'Loading more...' : 'Load More'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Item Details Modal */}
      <ItemDetailsModal
        isOpen={!!selectedItem}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onEdit={(item) => navigate(`/items/edit/${item.id}`)}
        onDelete={(item) => setItemToDelete(item)}
        onItemUpdated={() => loadItems(0)}
      />

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onItemAdded={() => loadItems(0)}
      />

      {/* Confirm Move to Trash Dialog */}
      <ConfirmDialog
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Move to Trash?"
        message={`"${itemToDelete?.name}" will be moved to Trash. You can easily restore it anytime.`}
        confirmText="Move to Trash"
        loading={deleting}
      />
    </div>
  );
}
