import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { categoryService } from '../../services/categoryService';
import { productService } from '../../services/productService';
import {
  DEFAULT_STORAGE_LOCATIONS,
  suggestCategoryId,
  suggestStorageLocation,
  mergeStorageLocations
} from '../../utils/productSuggestions';
import { compressProductImage } from '../../utils/imageCompression';
import { Plus, Upload, X } from 'lucide-react';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const DEFAULT_CATEGORIES = [
  { id: 1, name: 'Food' },
  { id: 2, name: 'Dairy Products' },
  { id: 3, name: 'Fruits and Vegetables' },
  { id: 4, name: 'Beverages' },
  { id: 5, name: 'Medicines' },
  { id: 6, name: 'Cosmetics' },
  { id: 7, name: 'Skincare' },
  { id: 8, name: 'Personal Care' },
  { id: 9, name: 'Household Products' },
  { id: 10, name: 'Cleaning Products' },
  { id: 11, name: 'Baby Products' },
  { id: 12, name: 'Other' },
  { id: 13, name: 'Face Care' },
  { id: 14, name: 'Hair Care' },
  { id: 15, name: 'Body Care' },
  { id: 16, name: 'Oral Care' },
  { id: 17, name: 'Hygiene' },
  { id: 18, name: 'Bakery' },
  { id: 19, name: 'Grocery' }
];

const WHERE_TO_STORE_OPTIONS = [
  'Refrigerator',
  'Freezer',
  'Kitchen Cabinet',
  'Bathroom',
  'Medicine Cabinet',
  'Other'
];

export default function QuickAddModal({ isOpen, onClose, onItemAdded }) {
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [storageOptions, setStorageOptions] = useState(DEFAULT_STORAGE_LOCATIONS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [categoryManual, setCategoryManual] = useState(false);
  const [storageManual, setStorageManual] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [addingLocation, setAddingLocation] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    categoryId: String(DEFAULT_CATEGORIES[0].id),
    expiryDate: '',
    storageLocation: 'Refrigerator',
    quantity: 1,
    brand: '',
    isFavorite: false
  });

  useEffect(() => {
    if (isOpen) {
      loadCategories();
      loadStorageLocations();
      // Set default expiry date to 7 days from now
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 7);
      const yyyy = defaultDate.getFullYear();
      const mm = String(defaultDate.getMonth() + 1).padStart(2, '0');
      const dd = String(defaultDate.getDate()).padStart(2, '0');

      setFormData({
        name: '',
        categoryId: String(DEFAULT_CATEGORIES[0].id),
        expiryDate: `${yyyy}-${mm}-${dd}`,
        storageLocation: 'Refrigerator',
        quantity: 1,
        brand: '',
        isFavorite: false
      });
      setCategoryManual(false);
      setStorageManual(false);
      setShowAddCategory(false);
      setNewCategoryName('');
      setShowAddLocation(false);
      setNewLocationName('');
      setImageFile(null);
      setImagePreview('');
      setError('');
    }
  }, [isOpen]);

  const loadStorageLocations = async () => {
    try {
      const res = await productService.getStorageLocations();
      if (res?.success && Array.isArray(res.locations)) {
        setStorageOptions(mergeStorageLocations(res.locations));
      }
    } catch {
      // Keep default locations if offline
    }
  };

  const handleNameChange = (val) => {
    const suggestedCatId = !categoryManual ? suggestCategoryId(val, categories) : null;
    const nextCatId = suggestedCatId || formData.categoryId;
    const nextCatName = categories.find((c) => String(c.id) === String(nextCatId))?.name || '';
    const suggestedLoc = !storageManual ? suggestStorageLocation(val, nextCatName, storageOptions) : null;

    setFormData((prev) => ({
      ...prev,
      name: val,
      ...(suggestedCatId ? { categoryId: suggestedCatId } : {}),
      ...(suggestedLoc ? { storageLocation: suggestedLoc } : {})
    }));
  };

  const handleAddCustomCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) {
      setError('Please enter a category name.');
      return;
    }
    const duplicate = categories.find((c) => c.name?.trim().toLowerCase() === clean.toLowerCase());
    if (duplicate) {
      setFormData((prev) => ({ ...prev, categoryId: String(duplicate.id) }));
      setCategoryManual(true);
      setShowAddCategory(false);
      setNewCategoryName('');
      setError('');
      return;
    }

    try {
      setAddingCategory(true);
      setError('');
      const res = await categoryService.createCategory({ name: clean });
      if (res?.success && res?.category) {
        setCategories((prev) => [...prev, res.category]);
        setFormData((prev) => ({ ...prev, categoryId: String(res.category.id) }));
        setCategoryManual(true);
        setShowAddCategory(false);
        setNewCategoryName('');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not add custom category.');
    } finally {
      setAddingCategory(false);
    }
  };

  const handleAddCustomLocation = async () => {
    const clean = newLocationName.trim();
    if (!clean) {
      setError('Please enter a storage location.');
      return;
    }

    const duplicate = storageOptions.find((loc) => loc.toLowerCase() === clean.toLowerCase());
    if (duplicate) {
      setFormData((prev) => ({ ...prev, storageLocation: duplicate }));
      setStorageManual(true);
      setShowAddLocation(false);
      setNewLocationName('');
      setError('');
      return;
    }

    try {
      setAddingLocation(true);
      setError('');
      const res = await productService.addStorageLocation(clean);
      const resolved = res?.location || clean;
      setStorageOptions((prev) => mergeStorageLocations(prev, resolved));
      setFormData((prev) => ({ ...prev, storageLocation: resolved }));
      setStorageManual(true);
      setShowAddLocation(false);
      setNewLocationName('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save custom storage location.');
    } finally {
      setAddingLocation(false);
    }
  };

  const loadCategories = async () => {
    try {
      setLoading(true);
      const res = await categoryService.getCategories();
      if (res.success && res.categories?.length > 0) {
        setCategories(res.categories);
        setFormData((prev) => {
          let nextCategoryId = String(res.categories[0].id);
          if (prev.categoryId && res.categories.some((c) => String(c.id) === prev.categoryId)) {
            nextCategoryId = prev.categoryId;
          } else {
            const prevName = DEFAULT_CATEGORIES.find((d) => String(d.id) === String(prev.categoryId))?.name;
            const byName = prevName
              ? res.categories.find((c) => c.name?.trim().toLowerCase() === prevName.toLowerCase())
              : null;
            if (byName) nextCategoryId = String(byName.id);
          }
          return { ...prev, categoryId: nextCategoryId };
        });
      }
    } catch (err) {
      console.error('Failed to load categories, using defaults:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const validExts = ['jpg', 'jpeg', 'png', 'webp'];
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) && !validExts.includes(ext)) {
      setError('Please select a valid image file (JPG, JPEG, PNG, or WEBP).');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image file size must be under 5 MB.');
      e.target.value = '';
      return;
    }

    setError('');
    const processedFile = await compressProductImage(file);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(processedFile);
    setImagePreview(URL.createObjectURL(processedFile));
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.categoryId || !formData.expiryDate) {
      setError('Please provide item name, category, and expiry date.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      const selectedCat = categories.find((c) => String(c.id) === String(formData.categoryId));
      const data = new FormData();
      data.append('name', formData.name.trim());
      data.append('categoryId', formData.categoryId);
      if (selectedCat?.name) data.append('categoryName', selectedCat.name);
      data.append('expiryDate', formData.expiryDate);
      data.append('storageLocation', formData.storageLocation);
      data.append('quantity', formData.quantity);
      if (formData.brand) data.append('brand', formData.brand);
      data.append('isFavorite', formData.isFavorite);
      if (imageFile) {
        data.append('image', imageFile);
      }

      await productService.createItem(data);
      if (onItemAdded) onItemAdded();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to add item. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quick Add Item" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl">
            {error}
          </div>
        )}

        {/* Item Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Item Name *
          </label>
          <div className="relative">
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Milk, Face Cream, Rice..."
              value={formData.name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Product Image (Optional) */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Product Image (Optional)
          </label>
          <div className="flex items-center gap-3">
            <label className="flex-1 cursor-pointer px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 bg-slate-50/70 dark:bg-slate-900/50 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 transition">
              <Upload className="w-4 h-4 text-indigo-500 shrink-0" />
              <span className="truncate">{imageFile ? imageFile.name : 'Choose from Gallery (JPG, PNG, WEBP)'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
            {imagePreview && (
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    if (imagePreview) URL.revokeObjectURL(imagePreview);
                    setImageFile(null);
                    setImagePreview('');
                  }}
                  aria-label="Remove image"
                  className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Category & Expiry Date Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Category *
              </label>
              <button
                type="button"
                onClick={() => setShowAddCategory((v) => !v)}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" />
                <span>Custom</span>
              </button>
            </div>
            <div className="relative">
              <select
                required
                value={formData.categoryId}
                onChange={(e) => {
                  const newId = e.target.value;
                  const catName = categories.find((c) => String(c.id) === String(newId))?.name || '';
                  const suggestedLoc = !storageManual
                    ? suggestStorageLocation(formData.name, catName, storageOptions)
                    : null;
                  setCategoryManual(true);
                  setFormData((prev) => ({
                    ...prev,
                    categoryId: newId,
                    ...(suggestedLoc ? { storageLocation: suggestedLoc } : {})
                  }));
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm cursor-pointer"
              >
                <option value="" disabled>
                  Select a category
                </option>
                {categories
                  .filter((c) => !['face care', 'hair care', 'body care', 'oral care', 'hygiene', 'personal care'].includes((c.name || '').trim().toLowerCase()))
                  .map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                {categories.some((c) => ['face care', 'hair care', 'body care', 'oral care', 'hygiene', 'personal care'].includes((c.name || '').trim().toLowerCase())) && (
                  <optgroup label="Personal Care">
                    {categories
                      .filter((c) => ['personal care', 'face care', 'hair care', 'body care', 'oral care', 'hygiene'].includes((c.name || '').trim().toLowerCase()))
                      .map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </div>
            {showAddCategory && (
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  disabled={addingCategory}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {addingCategory ? '...' : 'Add'}
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Expiry Date *
            </label>
            <input
              type="date"
              required
              value={formData.expiryDate}
              onChange={(e) => setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Where to Store & Quantity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Where to Store
              </label>
              <button
                type="button"
                onClick={() => setShowAddLocation((v) => !v)}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" />
                <span>Custom</span>
              </button>
            </div>
            <select
              value={formData.storageLocation}
              onChange={(e) => {
                const val = e.target.value;
                setStorageManual(true);
                setFormData((prev) => ({ ...prev, storageLocation: val }));
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm cursor-pointer"
            >
              <option value="">None (Optional)</option>
              {storageOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            {showAddLocation && (
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  type="text"
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  placeholder="New storage location..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddCustomLocation}
                  disabled={addingLocation}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {addingLocation ? '...' : 'Add'}
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Quantity
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Brand (Optional) */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Brand (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Nestlé, Nivea, Tylenol..."
            value={formData.brand}
            onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm shadow-indigo-200 dark:shadow-none transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Adding...' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
