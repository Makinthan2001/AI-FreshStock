'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { Supplier } from '@/lib/api/types';
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  toggleSupplierActive,
} from '@/lib/api/master-data';
import {
  Plus,
  Edit2,
  Power,
  RefreshCw,
  Truck,
  AlertTriangle,
  CheckCircle2,
  X,
  Phone,
  Mail,
  User,
} from 'lucide-react';

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    contactPerson: '',
    email: '',
    phone: '',
    leadTimeDays: 1,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Toggle active dialog
  const [toggleSupplier, setToggleSupplier] = useState<Supplier | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getSuppliers({ limit: 100 });
      setSuppliers(res.items);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch suppliers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const openCreateModal = () => {
    setEditingSupplier(null);
    setFormData({
      name: '',
      code: '',
      contactPerson: '',
      email: '',
      phone: '',
      leadTimeDays: 1,
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setFormData({
      name: supplier.name,
      code: supplier.code,
      contactPerson: supplier.contactPerson || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      leadTimeDays: supplier.leadTimeDays,
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) errors.name = 'Supplier name is required';
    if (!formData.code.trim()) errors.code = 'Supplier code is required';
    if (formData.leadTimeDays < 0) errors.leadTimeDays = 'Lead time cannot be negative';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, {
          name: formData.name.trim(),
          code: formData.code.trim().toUpperCase(),
          contactPerson: formData.contactPerson.trim() || undefined,
          email: formData.email.trim() || undefined,
          phone: formData.phone.trim() || undefined,
          leadTimeDays: Number(formData.leadTimeDays),
        });
        setSuccessMessage(`Supplier "${formData.name.trim()}" updated successfully.`);
      } else {
        await createSupplier({
          name: formData.name.trim(),
          code: formData.code.trim().toUpperCase(),
          contactPerson: formData.contactPerson.trim() || undefined,
          email: formData.email.trim() || undefined,
          phone: formData.phone.trim() || undefined,
          leadTimeDays: Number(formData.leadTimeDays),
        });
        setSuccessMessage(`Supplier "${formData.name.trim()}" registered successfully.`);
      }
      setIsModalOpen(false);
      await fetchSuppliers();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormErrors({ submit: err.message || 'Operation failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    if (!toggleSupplier) return;
    try {
      setToggleLoading(true);
      setError(null);
      await toggleSupplierActive(toggleSupplier.id, !toggleSupplier.isActive);
      setSuccessMessage(
        `Supplier "${toggleSupplier.name}" ${toggleSupplier.isActive ? 'deactivated' : 'activated'} successfully.`,
      );
      setToggleSupplier(null);
      await fetchSuppliers();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update supplier status');
      setToggleSupplier(null);
    } finally {
      setToggleLoading(false);
    }
  };

  const columns: ColumnDef<Supplier>[] = [
    {
      header: 'Supplier',
      accessorKey: 'name',
      cell: (sup) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground text-sm">
                {sup.name}
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                {sup.code}
              </span>
            </div>
            {sup.contactPerson && (
              <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <User className="w-3 h-3 text-muted-foreground/70" />
                {sup.contactPerson}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Contact Info',
      cell: (sup) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          {sup.email && (
            <div className="flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-muted-foreground/70" />
              <span>{sup.email}</span>
            </div>
          )}
          {sup.phone && (
            <div className="flex items-center gap-1.5">
              <Phone className="w-3 h-3 text-muted-foreground/70" />
              <span>{sup.phone}</span>
            </div>
          )}
          {!sup.email && !sup.phone && (
            <span className="text-muted-foreground/50 italic">None provided</span>
          )}
        </div>
      ),
    },
    {
      header: 'Lead Time',
      cell: (sup) => (
        <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-secondary/80 text-foreground">
          {sup.leadTimeDays} day{sup.leadTimeDays === 1 ? '' : 's'}
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Status',
      cell: (sup) => (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
            sup.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
              : 'bg-muted text-muted-foreground border-border'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${sup.isActive ? 'bg-emerald-500' : 'bg-muted-foreground'}`}
          />
          {sup.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
      align: 'center',
    },
    {
      header: 'Actions',
      cell: (sup) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditModal(sup)}
            className="h-8 px-2 text-xs text-foreground hover:bg-muted"
            title="Edit supplier"
          >
            <Edit2 className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
          <Button
            size="sm"
            variant={sup.isActive ? 'outline' : 'secondary'}
            onClick={() => setToggleSupplier(sup)}
            className={`h-8 px-2 text-xs ${
              sup.isActive
                ? 'text-destructive border-destructive/20 hover:bg-destructive/10'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
            title={sup.isActive ? 'Deactivate supplier' : 'Reactivate supplier'}
          >
            <Power className="w-3.5 h-3.5 mr-1" />
            {sup.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier Management"
        description="Manage vegetable growers, wholesale merchants, delivery lead times, and contact points."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Suppliers' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchSuppliers}
              disabled={loading}
              className="h-9 gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal} className="h-9 gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Add Supplier</span>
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

      {/* Suppliers Table */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <DataTable
          data={suppliers}
          columns={columns}
          searchKey="name"
          searchPlaceholder="Search suppliers by name..."
          emptyTitle="No suppliers found"
          emptyDescription="Click 'Add Supplier' to register your first produce supplier."
        />
      </div>

      {/* Add / Edit Supplier Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">
                {editingSupplier ? 'Edit Supplier' : 'Register New Supplier'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Supplier Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Nuwara Eliya Agro Wholesalers"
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
                    Supplier Code <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. S001, SUP-UPCOUNTRY"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({ ...formData, code: e.target.value.toUpperCase() })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground font-mono uppercase focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.code && (
                    <p className="text-xs text-destructive">{formErrors.code}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Contact Person <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sunil Perera"
                    value={formData.contactPerson}
                    onChange={(e) =>
                      setFormData({ ...formData, contactPerson: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Lead Time (days) <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={formData.leadTimeDays}
                    onChange={(e) =>
                      setFormData({ ...formData, leadTimeDays: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {formErrors.leadTimeDays && (
                    <p className="text-xs text-destructive">{formErrors.leadTimeDays}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Email Address <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="email"
                    placeholder="orders@growers.lk"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Phone Number <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="+94 77 123 4567"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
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
                    : editingSupplier
                      ? 'Update Supplier'
                      : 'Register Supplier'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate / Activate Confirm Dialog */}
      {toggleSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  toggleSupplier.isActive
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {toggleSupplier.isActive ? 'Deactivate Supplier?' : 'Reactivate Supplier?'}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Supplier: <strong>{toggleSupplier.name} ({toggleSupplier.code})</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {toggleSupplier.isActive
                ? 'Deactivating this supplier preserves past purchase order records but hides them from new order creation.'
                : 'Reactivating this supplier restores them to active ordering rosters.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setToggleSupplier(null)}
                disabled={toggleLoading}
              >
                Cancel
              </Button>
              <Button
                variant={toggleSupplier.isActive ? 'destructive' : 'default'}
                size="sm"
                onClick={handleToggleActive}
                disabled={toggleLoading}
              >
                {toggleLoading
                  ? 'Processing...'
                  : toggleSupplier.isActive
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
