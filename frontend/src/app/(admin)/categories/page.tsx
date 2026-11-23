'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { Category } from '@/lib/api/types';
import {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryActive,
} from '@/lib/api/master-data';
import {
  Plus,
  Edit2,
  Power,
  RefreshCw,
  FolderTree,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Deactivate dialog
  const [toggleCategory, setToggleCategory] = useState<Category | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getCategories({ limit: 100 });
      setCategories(res.items);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormData({ name: '', description: '' });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) {
      errors.name = 'Category name is required';
    } else if (formData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
        });
        setSuccessMessage(`Category "${formData.name.trim()}" updated successfully.`);
      } else {
        await createCategory({
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
        });
        setSuccessMessage(`Category "${formData.name.trim()}" created successfully.`);
      }
      setIsModalOpen(false);
      await fetchCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormErrors({ submit: err.message || 'Operation failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    if (!toggleCategory) return;
    try {
      setToggleLoading(true);
      setError(null);
      await toggleCategoryActive(toggleCategory.id, !toggleCategory.isActive);
      setSuccessMessage(
        `Category "${toggleCategory.name}" ${toggleCategory.isActive ? 'deactivated' : 'activated'} successfully.`,
      );
      setToggleCategory(null);
      await fetchCategories();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update category status');
      setToggleCategory(null);
    } finally {
      setToggleLoading(false);
    }
  };

  const columns: ColumnDef<Category>[] = [
    {
      header: 'Category Name',
      accessorKey: 'name',
      cell: (cat) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <FolderTree className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-foreground text-sm block">
              {cat.name}
            </span>
            {cat.description && (
              <span className="text-xs text-muted-foreground line-clamp-1">
                {cat.description}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Products',
      cell: (cat) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-muted text-foreground">
          {cat._count?.products ?? 0} item{(cat._count?.products ?? 0) === 1 ? '' : 's'}
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Status',
      cell: (cat) => (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
            cat.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
              : 'bg-muted text-muted-foreground border-border'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${cat.isActive ? 'bg-emerald-500' : 'bg-muted-foreground'}`}
          />
          {cat.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Actions',
      cell: (cat) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditModal(cat)}
            className="h-8 px-2 text-xs text-foreground hover:bg-muted"
            title="Edit category"
          >
            <Edit2 className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
          <Button
            size="sm"
            variant={cat.isActive ? 'outline' : 'secondary'}
            onClick={() => setToggleCategory(cat)}
            className={`h-8 px-2 text-xs ${
              cat.isActive
                ? 'text-destructive border-destructive/20 hover:bg-destructive/10'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
            title={cat.isActive ? 'Deactivate category' : 'Reactivate category'}
          >
            <Power className="w-3.5 h-3.5 mr-1" />
            {cat.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Management"
        description="Organize produce into fresh vegetable classifications and manage catalog structure."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Categories' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchCategories}
              disabled={loading}
              className="h-9 gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal} className="h-9 gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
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

      {/* Categories Table */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <DataTable
          data={categories}
          columns={columns}
          searchKey="name"
          searchPlaceholder="Search categories by name..."
          emptyTitle="No categories found"
          emptyDescription="Click 'Add Category' to create your first vegetable category."
        />
      </div>

      {/* Add / Edit Category Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">
                {editingCategory ? 'Edit Category' : 'Create New Category'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {formErrors.submit && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {formErrors.submit}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Category Name <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Leafy Greens, Nightshades"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                {formErrors.name && (
                  <p className="text-xs text-destructive">{formErrors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Description <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <textarea
                  placeholder="Brief description of produce in this category..."
                  rows={3}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full p-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? 'Saving...'
                    : editingCategory
                      ? 'Update Category'
                      : 'Create Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate / Activate Confirm Dialog */}
      {toggleCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  toggleCategory.isActive
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {toggleCategory.isActive ? 'Deactivate Category?' : 'Reactivate Category?'}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Category: <strong>{toggleCategory.name}</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {toggleCategory.isActive
                ? 'Deactivating this category prevents assigning it to new products. Categories with active products cannot be deactivated.'
                : 'Reactivating this category will make it available for new product assignments.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setToggleCategory(null)}
                disabled={toggleLoading}
              >
                Cancel
              </Button>
              <Button
                variant={toggleCategory.isActive ? 'destructive' : 'default'}
                size="sm"
                onClick={handleToggleActive}
                disabled={toggleLoading}
              >
                {toggleLoading
                  ? 'Processing...'
                  : toggleCategory.isActive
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
