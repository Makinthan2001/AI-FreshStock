'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { Category, PriceHistory, Product } from '@/lib/api/types';
import {
  getProducts,
  getCategories,
  createProduct,
  updateProduct,
  changeProductPrice,
  getProductPriceHistory,
  toggleProductActive,
  uploadProductImage,
} from '@/lib/api/master-data';
import {
  Plus,
  Edit2,
  DollarSign,
  History,
  Power,
  RefreshCw,
  Salad,
  AlertTriangle,
  CheckCircle2,
  X,
  TrendingUp,
  ImagePlus,
  Trash2,
} from 'lucide-react';

function ProductPhotoField({
  imageUrl,
  uploading,
  error,
  onUpload,
  onRemove,
}: {
  imageUrl: string;
  uploading: boolean;
  error?: string;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const inputId = React.useId();

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-foreground">Product Photo</label>
      <div className="flex items-center gap-4 p-3 rounded-xl border border-border bg-muted/20">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Product preview"
            className="w-16 h-16 rounded-lg object-cover border border-border shrink-0 bg-background"
          />
        ) : (
          <div className="w-16 h-16 rounded-lg border border-dashed border-border bg-background flex items-center justify-center text-muted-foreground shrink-0">
            <Salad className="w-6 h-6 text-emerald-600/60" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUpload(file);
                }
                e.target.value = '';
              }}
            />
            <label
              htmlFor={inputId}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted transition-colors ${
                uploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              {uploading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-emerald-600" />
              )}
              {uploading ? 'Uploading...' : imageUrl ? 'Change Photo' : 'Upload Photo'}
            </label>

            {imageUrl && !uploading && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRemove}
                className="h-8 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            JPG, PNG, WEBP or GIF up to 5 MB.
          </p>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  // Active item
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [priceHistories, setPriceHistories] = useState<PriceHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form states
  const [productFormData, setProductFormData] = useState({
    name: '',
    sku: '',
    categoryId: '',
    sellingPrice: 0,
    purchaseCost: 0,
    shelfLifeDays: 7,
    safetyStockKg: 0,
    minStockKg: 0,
    imageUrl: '',
  });

  const [priceFormData, setPriceFormData] = useState({
    sellingPrice: 0,
    purchaseCost: 0,
    reason: '',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Toggle active dialog
  const [toggleProduct, setToggleProduct] = useState<Product | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const fetchProductsAndCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [prodRes, catRes] = await Promise.all([
        getProducts({
          categoryId: selectedCategory || undefined,
          limit: 100,
        }),
        getCategories({ isActive: true, limit: 100 }),
      ]);
      setProducts(prodRes.items);
      setCategories(catRes.items);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch catalog data');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    fetchProductsAndCategories();
  }, [fetchProductsAndCategories]);

  // Open Create Dialog
  const openCreateModal = () => {
    setProductFormData({
      name: '',
      sku: '',
      categoryId: categories[0]?.id || '',
      sellingPrice: 100,
      purchaseCost: 75,
      shelfLifeDays: 7,
      safetyStockKg: 2,
      minStockKg: 5,
      imageUrl: '',
    });
    setFormErrors({});
    setIsCreateModalOpen(true);
  };

  // Open Edit Metadata Dialog (price excluded per architectural rules)
  const openEditModal = (product: Product) => {
    setActiveProduct(product);
    setProductFormData({
      name: product.name,
      sku: product.sku,
      categoryId: product.categoryId,
      sellingPrice: Number(product.sellingPrice),
      purchaseCost: Number(product.purchaseCost),
      shelfLifeDays: product.shelfLifeDays,
      safetyStockKg: Number(product.safetyStockKg),
      minStockKg: Number(product.minStockKg),
      imageUrl: product.imageUrl || '',
    });
    setFormErrors({});
    setIsEditModalOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    try {
      setUploadingImage(true);
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.imageUrl;
        return next;
      });
      const secureUrl = await uploadProductImage(file);
      setProductFormData((prev) => ({ ...prev, imageUrl: secureUrl }));
    } catch (err: any) {
      setFormErrors((prev) => ({
        ...prev,
        imageUrl: err?.message || 'Failed to upload product photo',
      }));
    } finally {
      setUploadingImage(false);
    }
  };

  // Open Change Price Dialog
  const openPriceModal = (product: Product) => {
    setActiveProduct(product);
    setPriceFormData({
      sellingPrice: Number(product.sellingPrice),
      purchaseCost: Number(product.purchaseCost),
      reason: '',
    });
    setFormErrors({});
    setIsPriceModalOpen(true);
  };

  // Open Price History Sheet
  const openHistoryModal = async (product: Product) => {
    setActiveProduct(product);
    setIsHistoryModalOpen(true);
    try {
      setHistoryLoading(true);
      const res = await getProductPriceHistory(product.id);
      setPriceHistories(res.history);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch price history');
    } finally {
      setHistoryLoading(false);
    }
  };

  // Handle Create Product
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!productFormData.name.trim()) errors.name = 'Name is required';
    if (!productFormData.sku.trim()) errors.sku = 'SKU is required';
    if (!productFormData.categoryId) errors.categoryId = 'Category is required';
    if (productFormData.sellingPrice <= 0) errors.sellingPrice = 'Selling price must be > 0';
    if (productFormData.purchaseCost <= 0) errors.purchaseCost = 'Purchase cost must be > 0';
    if (productFormData.shelfLifeDays < 1) errors.shelfLifeDays = 'Shelf life must be at least 1 day';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      await createProduct({
        name: productFormData.name.trim(),
        sku: productFormData.sku.trim().toUpperCase(),
        categoryId: productFormData.categoryId,
        sellingPrice: Number(productFormData.sellingPrice),
        purchaseCost: Number(productFormData.purchaseCost),
        shelfLifeDays: Number(productFormData.shelfLifeDays),
        safetyStockKg: Number(productFormData.safetyStockKg) || 0,
        minStockKg: Number(productFormData.minStockKg) || 0,
        imageUrl: productFormData.imageUrl || undefined,
      });

      setSuccessMessage(`Product "${productFormData.name.trim()}" created successfully.`);
      setIsCreateModalOpen(false);
      await fetchProductsAndCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormErrors({ submit: err.message || 'Failed to create product' });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Product
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    const errors: Record<string, string> = {};
    if (!productFormData.name.trim()) errors.name = 'Name is required';
    if (!productFormData.sku.trim()) errors.sku = 'SKU is required';
    if (!productFormData.categoryId) errors.categoryId = 'Category is required';
    if (productFormData.shelfLifeDays < 1) errors.shelfLifeDays = 'Shelf life must be at least 1 day';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      await updateProduct(activeProduct.id, {
        name: productFormData.name.trim(),
        sku: productFormData.sku.trim().toUpperCase(),
        categoryId: productFormData.categoryId,
        shelfLifeDays: Number(productFormData.shelfLifeDays),
        safetyStockKg: Number(productFormData.safetyStockKg) || 0,
        minStockKg: Number(productFormData.minStockKg) || 0,
        imageUrl: productFormData.imageUrl,
      });

      setSuccessMessage(`Product "${productFormData.name.trim()}" updated successfully.`);
      setIsEditModalOpen(false);
      await fetchProductsAndCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormErrors({ submit: err.message || 'Failed to update product' });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Price Change Submit
  const handlePriceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    const errors: Record<string, string> = {};
    if (priceFormData.sellingPrice <= 0) errors.sellingPrice = 'Selling price must be > 0';
    if (priceFormData.purchaseCost <= 0) errors.purchaseCost = 'Purchase cost must be > 0';
    if (
      Number(priceFormData.sellingPrice) === Number(activeProduct.sellingPrice) &&
      Number(priceFormData.purchaseCost) === Number(activeProduct.purchaseCost)
    ) {
      errors.submit = 'Change at least one price (Selling Price or Purchase Cost) before applying.';
    }
    if (!priceFormData.reason.trim() || priceFormData.reason.trim().length < 5) {
      errors.reason = 'A valid explanation (at least 5 characters) is required for price audit trails';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      await changeProductPrice(activeProduct.id, {
        sellingPrice: Number(priceFormData.sellingPrice),
        purchaseCost: Number(priceFormData.purchaseCost),
        reason: priceFormData.reason.trim(),
      });

      setSuccessMessage(
        `Prices for "${activeProduct.name}" updated with immutable audit trail.`,
      );
      setIsPriceModalOpen(false);
      await fetchProductsAndCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormErrors({ submit: err.message || 'Price revision failed' });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Toggle Active
  const handleToggleActive = async () => {
    if (!toggleProduct) return;
    try {
      setToggleLoading(true);
      setError(null);
      await toggleProductActive(toggleProduct.id, !toggleProduct.isActive);
      setSuccessMessage(
        `Product "${toggleProduct.name}" ${toggleProduct.isActive ? 'deactivated' : 'activated'} successfully.`,
      );
      setToggleProduct(null);
      await fetchProductsAndCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update product status');
      setToggleProduct(null);
    } finally {
      setToggleLoading(false);
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      header: 'Product',
      accessorKey: 'name',
      cell: (p) => (
        <div className="flex items-center gap-2.5">
          {p.imageUrl ? (
            <img
              src={p.imageUrl}
              alt={p.name}
              className="w-9 h-9 rounded-lg object-cover border border-border shrink-0 bg-background"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Salad className="w-4 h-4" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground text-sm">
                {p.name}
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                {p.sku}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {p.category?.name || 'Unassigned'}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Selling Price (LKR)',
      cell: (p) => (
        <div className="text-right font-mono font-medium text-sm text-foreground">
          LKR {Number(p.sellingPrice).toFixed(2)}/kg
        </div>
      ),
      align: 'right',
    },
    {
      header: 'Cost Price (LKR)',
      cell: (p) => (
        <div className="text-right font-mono text-xs text-muted-foreground">
          LKR {Number(p.purchaseCost).toFixed(2)}/kg
        </div>
      ),
      align: 'right',
    },
    {
      header: 'Shelf Life',
      cell: (p) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-secondary text-foreground">
          {p.shelfLifeDays} days
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Status',
      cell: (p) => (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
            p.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
              : 'bg-muted text-muted-foreground border-border'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${p.isActive ? 'bg-emerald-500' : 'bg-muted-foreground'}`}
          />
          {p.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Actions',
      cell: (p) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditModal(p)}
            className="h-8 px-2 text-xs text-foreground hover:bg-muted"
            title="Edit details"
          >
            <Edit2 className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openPriceModal(p)}
            className="h-8 px-2 text-xs text-primary hover:bg-primary/10"
            title="Revise Selling/Cost Price with Reason"
          >
            <DollarSign className="w-3.5 h-3.5 mr-1" />
            Price
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openHistoryModal(p)}
            className="h-8 px-2 text-xs text-muted-foreground hover:bg-muted"
            title="View Price Audit Trail"
          >
            <History className="w-3.5 h-3.5 mr-1" />
            History
          </Button>
          <Button
            size="sm"
            variant={p.isActive ? 'outline' : 'secondary'}
            onClick={() => setToggleProduct(p)}
            className={`h-8 px-2 text-xs ${
              p.isActive
                ? 'text-destructive border-destructive/20 hover:bg-destructive/10'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
            title={p.isActive ? 'Deactivate product' : 'Reactivate product'}
          >
            <Power className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Management"
        description="Catalog master data, shelf life configurations, and audit-trailed selling price revisions."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Products' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchProductsAndCategories}
              disabled={loading}
              className="h-9 gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal} className="h-9 gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </Button>
          </div>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2 animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Category Filter Pill Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setSelectedCategory('')}
          className={`px-3 py-1.5 rounded-full font-medium transition-colors border ${
            selectedCategory === ''
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-card border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          All Categories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3 py-1.5 rounded-full font-medium transition-colors border whitespace-nowrap ${
              selectedCategory === c.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Products Table */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <DataTable
          data={products}
          columns={columns}
          searchKey="name"
          searchPlaceholder="Search vegetables by name..."
          emptyTitle="No products found"
          emptyDescription="Click 'Add Product' to create your first vegetable catalog item."
        />
      </div>

      {/* Create Product Dialog */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">
                Add New Vegetable Product
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {formErrors.submit && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {formErrors.submit}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Product Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Red Onion, Bell Pepper"
                    value={productFormData.name}
                    onChange={(e) =>
                      setProductFormData({ ...productFormData, name: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.name && (
                    <p className="text-xs text-destructive">{formErrors.name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    SKU Code <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. SKU-TOM-01"
                    value={productFormData.sku}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        sku: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground font-mono uppercase focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.sku && (
                    <p className="text-xs text-destructive">{formErrors.sku}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Vegetable Category <span className="text-destructive">*</span>
                </label>
                <select
                  value={productFormData.categoryId}
                  onChange={(e) =>
                    setProductFormData({
                      ...productFormData,
                      categoryId: e.target.value,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="">Select a category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {formErrors.categoryId && (
                  <p className="text-xs text-destructive">{formErrors.categoryId}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Selling Price (LKR/kg) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={productFormData.sellingPrice}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        sellingPrice: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.sellingPrice && (
                    <p className="text-xs text-destructive">{formErrors.sellingPrice}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Purchase Cost (LKR/kg) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={productFormData.purchaseCost}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        purchaseCost: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.purchaseCost && (
                    <p className="text-xs text-destructive">{formErrors.purchaseCost}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Shelf Life (days) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={productFormData.shelfLifeDays}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        shelfLifeDays: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.shelfLifeDays && (
                    <p className="text-xs text-destructive">{formErrors.shelfLifeDays}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Min Stock (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={productFormData.minStockKg}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        minStockKg: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Safety Stock (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={productFormData.safetyStockKg}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        safetyStockKg: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              <ProductPhotoField
                imageUrl={productFormData.imageUrl}
                uploading={uploadingImage}
                error={formErrors.imageUrl}
                onUpload={handleImageUpload}
                onRemove={() => setProductFormData({ ...productFormData, imageUrl: '' })}
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={submitting || uploadingImage}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || uploadingImage}>
                  {submitting ? 'Creating...' : 'Create Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Metadata Dialog (No price fields) */}
      {isEditModalOpen && activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Edit Product Details
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Modifying: <strong>{activeProduct.name}</strong>
                </p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
              <strong>Architectural Notice:</strong> Selling price and purchase cost changes must be made via the dedicated <strong>Price Revision</strong> action to preserve an immutable audit trail.
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {formErrors.submit && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {formErrors.submit}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Product Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    value={productFormData.name}
                    onChange={(e) =>
                      setProductFormData({ ...productFormData, name: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.name && (
                    <p className="text-xs text-destructive">{formErrors.name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    SKU Code <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    value={productFormData.sku}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        sku: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground font-mono uppercase focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.sku && (
                    <p className="text-xs text-destructive">{formErrors.sku}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Vegetable Category <span className="text-destructive">*</span>
                </label>
                <select
                  value={productFormData.categoryId}
                  onChange={(e) =>
                    setProductFormData({
                      ...productFormData,
                      categoryId: e.target.value,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Shelf Life (days) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={productFormData.shelfLifeDays}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        shelfLifeDays: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Min Stock (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={productFormData.minStockKg}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        minStockKg: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Safety Stock (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={productFormData.safetyStockKg}
                    onChange={(e) =>
                      setProductFormData({
                        ...productFormData,
                        safetyStockKg: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              <ProductPhotoField
                imageUrl={productFormData.imageUrl}
                uploading={uploadingImage}
                error={formErrors.imageUrl}
                onUpload={handleImageUpload}
                onRemove={() => setProductFormData({ ...productFormData, imageUrl: '' })}
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={submitting || uploadingImage}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || uploadingImage}>
                  {submitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Price Modal (Atomic Price Revision with Mandatory Reason) */}
      {isPriceModalOpen && activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Revise Product Price
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {activeProduct.name} ({activeProduct.sku})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPriceModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-muted/60 text-xs">
              <div>
                <span className="text-muted-foreground block">Current Selling Price:</span>
                <span className="font-mono font-bold text-foreground text-sm">
                  LKR {Number(activeProduct.sellingPrice).toFixed(2)}/kg
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Current Purchase Cost:</span>
                <span className="font-mono font-bold text-foreground text-sm">
                  LKR {Number(activeProduct.purchaseCost).toFixed(2)}/kg
                </span>
              </div>
            </div>

            <form onSubmit={handlePriceSubmit} className="space-y-4">
              {formErrors.submit && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {formErrors.submit}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    New Selling Price (LKR) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={priceFormData.sellingPrice}
                    onChange={(e) =>
                      setPriceFormData({
                        ...priceFormData,
                        sellingPrice: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.sellingPrice && (
                    <p className="text-xs text-destructive">{formErrors.sellingPrice}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    New Purchase Cost (LKR) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={priceFormData.purchaseCost}
                    onChange={(e) =>
                      setPriceFormData({
                        ...priceFormData,
                        purchaseCost: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.purchaseCost && (
                    <p className="text-xs text-destructive">{formErrors.purchaseCost}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Reason for Revision <span className="text-destructive">*</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Wholesale price increase from Dambulla economic centre"
                  value={priceFormData.reason}
                  onChange={(e) =>
                    setPriceFormData({ ...priceFormData, reason: e.target.value })
                  }
                  className="w-full p-2.5 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                />
                {formErrors.reason && (
                  <p className="text-xs text-destructive">{formErrors.reason}</p>
                )}
                <span className="text-[11px] text-muted-foreground block">
                  Mandatory for auditing. Past receipts and active weighing labels maintain snapshot prices.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsPriceModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Applying Revision...' : 'Apply Price Revision'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Price History Modal */}
      {isHistoryModalOpen && activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Price Revision History
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {activeProduct.name} ({activeProduct.sku})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 pr-1">
              {historyLoading ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  Loading immutable price audit log...
                </div>
              ) : priceHistories.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No previous price revisions recorded for this product.
                </div>
              ) : (
                <div className="space-y-3">
                  {priceHistories.map((h) => (
                    <div
                      key={h.id}
                      className="p-3.5 rounded-xl border border-border bg-card/60 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">
                          {new Date(h.createdAt).toLocaleString()}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                          By: {h.changedBy?.fullName || h.changedBy?.username || 'System'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Selling Price Revision:</span>
                          <span className="font-mono text-sm">
                            <span className="line-through text-muted-foreground mr-1.5">
                              LKR {Number(h.oldSellingPrice).toFixed(2)}
                            </span>
                            <span className="font-bold text-foreground">
                              LKR {Number(h.newSellingPrice).toFixed(2)}
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Purchase Cost Revision:</span>
                          <span className="font-mono text-sm">
                            <span className="line-through text-muted-foreground mr-1.5">
                              LKR {Number(h.oldPurchaseCost).toFixed(2)}
                            </span>
                            <span className="font-bold text-foreground">
                              LKR {Number(h.newPurchaseCost).toFixed(2)}
                            </span>
                          </span>
                        </div>
                      </div>
                      <div className="pt-1 border-t border-border/60 text-muted-foreground">
                        <strong className="text-foreground">Reason:</strong> {h.reason}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsHistoryModalOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate / Activate Confirm Dialog */}
      {toggleProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  toggleProduct.isActive
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {toggleProduct.isActive ? 'Deactivate Product?' : 'Reactivate Product?'}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Produce: <strong>{toggleProduct.name}</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {toggleProduct.isActive
                ? 'Deactivating this vegetable prevents weighing station operators from issuing new QR labels. Past inventory records, batch tracking, and sales history remain intact.'
                : 'Reactivating this vegetable will immediately restore it to weighing station catalog search lists.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setToggleProduct(null)}
                disabled={toggleLoading}
              >
                Cancel
              </Button>
              <Button
                variant={toggleProduct.isActive ? 'destructive' : 'default'}
                size="sm"
                onClick={handleToggleActive}
                disabled={toggleLoading}
              >
                {toggleLoading
                  ? 'Processing...'
                  : toggleProduct.isActive
                    ? 'Confirm Deactivation'
                    : 'Confirm Activation'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
