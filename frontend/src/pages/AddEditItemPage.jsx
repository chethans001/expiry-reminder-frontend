import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { productService } from '../services/productService';
import { categoryService } from '../services/categoryService';
import { calculateExpiry } from '../utils/dateUtils';
import {
  DEFAULT_STORAGE_LOCATIONS,
  suggestCategoryId,
  suggestStorageLocation,
  mergeStorageLocations
} from '../utils/productSuggestions';
import { compressProductImage } from '../utils/imageCompression';
import ExpiryBadge from '../components/common/ExpiryBadge';
import { getAssetUrl } from '../services/api';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Upload,
  X,
  Calendar,
  Tag,
  Save,
  Trash2,
  Heart,
  Layers,
  Sparkles,
  AlertCircle,
  Plus
} from 'lucide-react';

const WHERE_TO_STORE_OPTIONS = [
  'Refrigerator',
  'Freezer',
  'Kitchen Cabinet',
  'Bathroom',
  'Medicine Cabinet',
  'Other'
];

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

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function AddEditItemPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [storageOptions, setStorageOptions] = useState(DEFAULT_STORAGE_LOCATIONS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [categoryManual, setCategoryManual] = useState(isEditing);
  const [storageManual, setStorageManual] = useState(isEditing);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [addingLocation, setAddingLocation] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState(isEditing ? '' : String(DEFAULT_CATEGORIES[0].id));
  const [storageLocation, setStorageLocation] = useState('Refrigerator');
  const [quantity, setQuantity] = useState(1);
  const [purchaseDate, setPurchaseDate] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);

  // Image Upload State
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeImage, setRemoveImage] = useState(false);

  useEffect(() => {
    loadCategories();
    loadStorageLocations();
    if (isEditing) {
      loadItemData();
    } else {
      // Set default expiry date 14 days from now
      const d = new Date();
      d.setDate(d.getDate() + 14);
      setExpiryDate(d.toISOString().split('T')[0]);
    }
  }, [id]);

  const loadCategories = async () => {
    try {
      const res = await categoryService.getCategories();
      if (res.success && res.categories?.length > 0) {
        setCategories(res.categories);
        if (!isEditing) {
          setCategoryId((prev) => {
            if (prev && res.categories.some((c) => String(c.id) === prev)) {
              return prev;
            }
            const prevName = DEFAULT_CATEGORIES.find((d) => String(d.id) === String(prev))?.name;
            if (prevName) {
              const byName = res.categories.find(
                (c) => c.name?.trim().toLowerCase() === prevName.toLowerCase()
              );
              if (byName) return String(byName.id);
            }
            return String(res.categories[0].id);
          });
        }
      }
    } catch (err) {
      console.error('Failed to load categories, using defaults:', err);
    }
  };

  const loadStorageLocations = async () => {
    try {
      const res = await productService.getStorageLocations();
      if (res?.success && Array.isArray(res.locations)) {
        setStorageOptions((prev) => mergeStorageLocations([...prev, ...res.locations]));
      }
    } catch {
      // Keep default locations if offline
    }
  };

  const loadItemData = async () => {
    try {
      setLoading(true);
      const res = await productService.getItemById(id);
      if (res.success && res.item) {
        const item = res.item;
        setName(item.name || '');
        setBrand(item.brand || '');
        setCategoryId(String(item.categoryId));
        setStorageLocation(item.storageLocation ?? '');
        if (item.storageLocation) {
          setStorageOptions((prev) => mergeStorageLocations(prev, item.storageLocation));
        }
        setQuantity(item.quantity || 1);
        setIsFavorite(Boolean(item.isFavorite));

        if (item.expiryDate) {
          setExpiryDate(new Date(item.expiryDate).toISOString().split('T')[0]);
        }
        if (item.purchaseDate) {
          setPurchaseDate(new Date(item.purchaseDate).toISOString().split('T')[0]);
        }
        if (item.manufacturingDate) {
          setManufacturingDate(new Date(item.manufacturingDate).toISOString().split('T')[0]);
        }
        if (item.imageUrl) {
          setImagePreview(getAssetUrl(item.imageUrl));
          setRemoveImage(false);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load item details.');
    } finally {
      setLoading(false);
    }
  };

  const handleNameChange = (val) => {
    setName(val);
    if (isEditing) return;

    const suggestedCatId = !categoryManual ? suggestCategoryId(val, categories) : null;
    const nextCatId = suggestedCatId || categoryId;
    if (suggestedCatId) {
      setCategoryId(suggestedCatId);
    }
    const nextCatName = categories.find((c) => String(c.id) === String(nextCatId))?.name || '';
    const suggestedLoc = !storageManual ? suggestStorageLocation(val, nextCatName, storageOptions) : null;
    if (suggestedLoc) {
      setStorageLocation(suggestedLoc);
    }
  };

  const handleAddCustomCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) {
      setError('Please enter a category name.');
      return;
    }
    const duplicate = categories.find((c) => c.name?.trim().toLowerCase() === clean.toLowerCase());
    if (duplicate) {
      setCategoryId(String(duplicate.id));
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
        setCategoryId(String(res.category.id));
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
      setStorageLocation(duplicate);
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
      setStorageLocation(resolved);
      setStorageManual(true);
      setShowAddLocation(false);
      setNewLocationName('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save custom storage location.');
    } finally {
      setAddingLocation(false);
    }
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const validExts = ['jpg', 'jpeg', 'png', 'webp'];
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) && !validExts.includes(ext)) {
      setError('Please select a valid image file (JPG, JPEG, PNG, or WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image file size must be under 5 MB.');
      return;
    }

    setError('');
    const processedFile = await compressProductImage(file);
    setImageFile(processedFile);
    setImagePreview(URL.createObjectURL(processedFile));
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !categoryId || !expiryDate) {
      setError('Item name, category, and expiry date are required.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      const selectedCat = categories.find((c) => String(c.id) === String(categoryId));
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('categoryId', categoryId);
      if (selectedCat?.name) formData.append('categoryName', selectedCat.name);
      formData.append('expiryDate', expiryDate);
      formData.append('storageLocation', storageLocation);
      formData.append('quantity', quantity);
      if (brand) formData.append('brand', brand.trim());
      if (purchaseDate) formData.append('purchaseDate', purchaseDate);
      if (manufacturingDate) formData.append('manufacturingDate', manufacturingDate);
      formData.append('isFavorite', isFavorite);

      if (imageFile) {
        formData.append('image', imageFile);
      } else if (isEditing && removeImage) {
        formData.append('removeImage', 'true');
      }

      if (isEditing) {
        await productService.updateItem(id, formData);
      } else {
        await productService.createItem(formData);
        // Trigger celebratory confetti for adding a new item
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 }
          });
        } catch (e) {
          // ignore
        }
      }

      navigate('/items');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to save item.');
    } finally {
      setSaving(false);
    }
  };

  // Live Smart Expiry Preview Calculation
  const liveExpiry = expiryDate ? calculateExpiry(expiryDate) : null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Breadcrumb & Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/items"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {isEditing ? 'Edit Household Item' : 'Add New Item'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEditing
                ? 'Update expiry date, category, or notes'
                : 'Track food, medicines, or personal care products'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsFavorite(!isFavorite)}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
            isFavorite
              ? 'bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-950/40 dark:border-rose-900'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500' : ''}`} />
          <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Form Card */}
      <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-8 space-y-6">
        {/* Section 1: Item Basic Details & Product Image */}
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {/* Product Image Picker */}
          <div className="w-full sm:w-44 shrink-0">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
              Product Image
            </label>
            <div className="relative group cursor-pointer w-full h-40 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 overflow-hidden flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900/40 transition">
              {imagePreview ? (
                <>
                  <img
                    src={imagePreview}
                    alt="Item Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-medium pointer-events-none">
                    Change Image
                  </div>
                </>
              ) : (
                <div className="text-center p-3">
                  <Upload className="w-7 h-7 text-slate-400 mx-auto mb-1 group-hover:text-indigo-500 transition" />
                  <span className="text-[11px] font-medium text-slate-500 block">
                    Upload photo
                  </span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">JPG, JPEG, PNG, WEBP</span>
                </div>
              )}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </div>
            {imagePreview && (
              <button
                type="button"
                onClick={handleRemoveImage}
                className="mt-2 w-full py-1.5 px-2.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold transition flex items-center justify-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove Image</span>
              </button>
            )}
          </div>

          {/* Name, Category & Brand */}
          <div className="flex-1 w-full space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Item Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Whole Milk, Paracetamol, Face Wash, Greek Yogurt..."
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <select
                  required
                  value={categoryId}
                  onChange={(e) => {
                    const newId = e.target.value;
                    setCategoryManual(true);
                    setCategoryId(newId);
                    if (!isEditing && !storageManual) {
                      const catName = categories.find((c) => String(c.id) === String(newId))?.name || '';
                      const suggestedLoc = suggestStorageLocation(name, catName, storageOptions);
                      if (suggestedLoc) setStorageLocation(suggestedLoc);
                    }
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
                  Brand / Manufacturer
                </label>
                <input
                  type="text"
                  placeholder="e.g. Nestlé, Pfizer, Dettol, Horizon..."
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Expiry Date & Smart Live Preview */}
        <div className="p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label className="block text-xs font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider mb-1">
                Expiry Date *
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-semibold"
              />
            </div>

            {liveExpiry && (
              <div className="flex flex-col items-start sm:items-end">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">
                  Smart Expiry Status Preview
                </span>
                <ExpiryBadge
                  status={liveExpiry.status}
                  label={liveExpiry.label}
                  daysRemaining={liveExpiry.daysRemaining}
                />
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Where to Store & Quantity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              value={storageLocation}
              onChange={(e) => {
                setStorageManual(true);
                setStorageLocation(e.target.value);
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
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Section 4: Optional Dates (Purchase & Mfg) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Purchase Date (Optional)
            </label>
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Manufacturing Date (Optional)
            </label>
            <input
              type="date"
              value={manufacturingDate}
              onChange={(e) => setManufacturingDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <Link
            to="/items"
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 dark:shadow-none transition flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Item...' : isEditing ? 'Save Changes' : 'Add Item'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
