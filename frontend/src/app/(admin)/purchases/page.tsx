'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import {
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  Supplier,
} from '@/lib/api/types';
import { getProducts, getSuppliers } from '@/lib/api/master-data';
import {
  createPurchaseOrder,
  getPurchases,
  receiveDelivery,
  updatePurchaseOrderStatus,
} from '@/lib/api/purchases';
import {
  Plus,
  RefreshCw,
  Eye,
  Send,
  PackageCheck,
  Ban,
  CheckCircle2,
  AlertTriangle,
  X,
  Trash2,
  Calendar,
  Layers,
} from 'lucide-react';

interface CreateItemRow {
  productId: string;
  orderedQtyKg: number;
  unitCost: number;
}

interface ReceiveItemRow {
  purchaseOrderItemId: string;
  productName: string;
  orderedQtyKg: number;
  alreadyReceivedKg: number;
  remainingToReceiveKg: number;
  receivedQtyKg: number;
  unitCost: number;
  expiryDate: string;
  batchNumber: string;
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createSupplierId, setCreateSupplierId] = useState('');
  const [createNotes, setCreateNotes] = useState('');
  const [createExpectedAt, setCreateExpectedAt] = useState('');
  const [createItems, setCreateItems] = useState<CreateItemRow[]>([]);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // View Details Modal
  const [viewPo, setViewPo] = useState<PurchaseOrder | null>(null);

  // Receive Goods Modal
  const [receivePo, setReceivePo] = useState<PurchaseOrder | null>(null);
  const [receiveRows, setReceiveRows] = useState<ReceiveItemRow[]>([]);
  const [receiveNotes, setReceiveNotes] = useState('');
  const [submittingReceive, setSubmittingReceive] = useState(false);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const fetchPurchases = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getPurchases({
        supplierId: selectedSupplierId || undefined,
        status: (selectedStatus as PurchaseOrderStatus) || undefined,
        limit: 100,
      });
      setPurchases(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load purchase orders');
    } finally {
      setLoading(false);
    }
  }, [selectedSupplierId, selectedStatus]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  useEffect(() => {
    async function loadMetadata() {
      try {
        const [supRes, prodRes] = await Promise.all([
          getSuppliers({ isActive: true, limit: 100 }),
          getProducts({ isActive: true, limit: 100 }),
        ]);
        setSuppliers(supRes.items);
        setProducts(prodRes.items);
      } catch (err) {
        console.error('Failed to load suppliers/products', err);
      }
    }
    loadMetadata();
  }, []);

  const openCreateModal = () => {
    setCreateSupplierId(suppliers[0]?.id || '');
    setCreateNotes('');
    setCreateExpectedAt('');
    setCreateItems([
      {
        productId: products[0]?.id || '',
        orderedQtyKg: 10,
        unitCost: Number(products[0]?.purchaseCost || 50),
      },
    ]);
    setCreateErrors({});
    setIsCreateOpen(true);
  };

  const handleAddItemRow = () => {
    const defaultProduct = products[0];
    setCreateItems((prev) => [
      ...prev,
      {
        productId: defaultProduct?.id || '',
        orderedQtyKg: 10,
        unitCost: Number(defaultProduct?.purchaseCost || 50),
      },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    setCreateItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof CreateItemRow, value: any) => {
    setCreateItems((prev) => {
      const updated = [...prev];
      if (field === 'productId') {
        const prod = products.find((p) => p.id === value);
        updated[index] = {
          ...updated[index],
          productId: value,
          unitCost: prod ? Number(prod.purchaseCost) : updated[index].unitCost,
        };
      } else {
        updated[index] = { ...updated[index], [field]: value };
      }
      return updated;
    });
  };

  const calculatedTotal = createItems.reduce(
    (sum, item) => sum + (Number(item.orderedQtyKg) || 0) * (Number(item.unitCost) || 0),
    0,
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!createSupplierId) errors.supplierId = 'Supplier is required';
    if (createItems.length === 0) errors.items = 'At least one product item is required';

    for (let i = 0; i < createItems.length; i++) {
      if (!createItems[i].productId) errors[`item_${i}`] = 'Product is required';
      if (createItems[i].orderedQtyKg <= 0) errors[`item_${i}`] = 'Quantity must be > 0';
      if (createItems[i].unitCost <= 0) errors[`item_${i}`] = 'Unit cost must be > 0';
    }

    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      return;
    }

    try {
      setSubmittingCreate(true);
      setCreateErrors({});
      const created = await createPurchaseOrder({
        supplierId: createSupplierId,
        notes: createNotes.trim() || undefined,
        expectedAt: createExpectedAt ? new Date(createExpectedAt).toISOString() : undefined,
        items: createItems.map((it) => ({
          productId: it.productId,
          orderedQtyKg: Number(it.orderedQtyKg),
          unitCost: Number(it.unitCost),
        })),
      });

      setSuccessMessage(`Purchase order ${created.poNumber} created successfully.`);
      setIsCreateOpen(false);
      await fetchPurchases();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setCreateErrors({ submit: err.message || 'Failed to create purchase order' });
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleStatusChange = async (po: PurchaseOrder, newStatus: PurchaseOrderStatus) => {
    try {
      await updatePurchaseOrderStatus(po.id, newStatus);
      setSuccessMessage(`PO ${po.poNumber} status updated to ${newStatus}.`);
      await fetchPurchases();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update PO status');
    }
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    setReceivePo(po);
    setReceiveNotes('');
    setReceiveError(null);

    const now = new Date();
    const rows: ReceiveItemRow[] = po.items.map((it) => {
      const ordered = Number(it.orderedQtyKg);
      const received = Number(it.receivedQtyKg);
      const remaining = Math.max(0, ordered - received);
      const shelfDays = it.product?.shelfLifeDays || 7;
      const defaultExpiry = new Date(now.getTime() + shelfDays * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      return {
        purchaseOrderItemId: it.id,
        productName: it.product?.name || 'Product',
        orderedQtyKg: ordered,
        alreadyReceivedKg: received,
        remainingToReceiveKg: remaining,
        receivedQtyKg: remaining,
        unitCost: Number(it.unitCost),
        expiryDate: defaultExpiry,
        batchNumber: '',
      };
    });

    setReceiveRows(rows);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;

    const validItems = receiveRows.filter((r) => r.receivedQtyKg > 0);
    if (validItems.length === 0) {
      setReceiveError('Please enter a received quantity greater than 0 for at least one item');
      return;
    }

    try {
      setSubmittingReceive(true);
      setReceiveError(null);

      const receiveKey = `RCV-UI-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      await receiveDelivery(receivePo.id, {
        receiveKey,
        notes: receiveNotes.trim() || undefined,
        items: validItems.map((v) => ({
          purchaseOrderItemId: v.purchaseOrderItemId,
          receivedQtyKg: Number(v.receivedQtyKg),
          unitCost: Number(v.unitCost),
          expiryDate: v.expiryDate ? new Date(v.expiryDate).toISOString() : undefined,
          batchNumber: v.batchNumber.trim() || undefined,
        })),
      });

      setSuccessMessage(`Delivery received for ${receivePo.poNumber}. Batches successfully created.`);
      setReceivePo(null);
      await fetchPurchases();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setReceiveError(err.message || 'Failed to receive delivery');
    } finally {
      setSubmittingReceive(false);
    }
  };

  const getStatusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
      case 'ORDERED':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300';
      case 'PARTIALLY_RECEIVED':
        return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
      case 'RECEIVED':
        return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';
      case 'CANCELLED':
        return 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
      default:
        return 'bg-zinc-100 text-zinc-700';
    }
  };

  const columns: ColumnDef<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      accessorKey: 'poNumber',
      cell: (row) => (
        <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
          {row.poNumber}
        </span>
      ),
    },
    {
      header: 'Supplier',
      cell: (row) => (
        <div>
          <div className="font-medium text-zinc-900 dark:text-zinc-100">
            {row.supplier.name}
          </div>
          <div className="text-xs text-zinc-500 font-mono">{row.supplier.code}</div>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(
            row.status,
          )}`}
        >
          {row.status.replace('_', ' ')}
        </span>
      ),
    },
    {
      header: 'Items',
      cell: (row) => (
        <span className="text-zinc-600 dark:text-zinc-400">
          {row.items.length} {row.items.length === 1 ? 'item' : 'items'}
        </span>
      ),
    },
    {
      header: 'Total Cost',
      accessorKey: 'totalCost',
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          Rs. {Number(row.totalCost).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Created Date',
      accessorKey: 'createdAt',
      cell: (row) => (
        <span className="text-xs text-zinc-500">
          {new Date(row.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewPo(row)}
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </Button>

          {row.status === 'DRAFT' && (
            <Button
              variant="outline"
              size="sm"
              className="text-blue-600 hover:text-blue-700"
              onClick={() => handleStatusChange(row, 'ORDERED')}
              title="Mark as Ordered"
            >
              <Send className="h-3.5 w-3.5 mr-1" />
              Order
            </Button>
          )}

          {(row.status === 'ORDERED' || row.status === 'PARTIALLY_RECEIVED') && (
            <Button
              variant="outline"
              size="sm"
              className="text-emerald-600 hover:text-emerald-700"
              onClick={() => openReceiveModal(row)}
              title="Receive Delivery"
            >
              <PackageCheck className="h-3.5 w-3.5 mr-1" />
              Receive
            </Button>
          )}

          {(row.status === 'DRAFT' || row.status === 'ORDERED') && (
            <Button
              variant="ghost"
              size="sm"
              className="text-rose-500 hover:text-rose-700"
              onClick={() => handleStatusChange(row, 'CANCELLED')}
              title="Cancel PO"
            >
              <Ban className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const totalPos = purchases.length;
  const orderedCount = purchases.filter((p) => p.status === 'ORDERED').length;
  const partialCount = purchases.filter((p) => p.status === 'PARTIALLY_RECEIVED').length;
  const receivedCount = purchases.filter((p) => p.status === 'RECEIVED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases & Deliveries"
        description="Manage supplier purchase orders, track delivery lifecycles, and receive traceable inventory batches."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Purchases' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchPurchases} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={openCreateModal} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              New Purchase Order
            </Button>
          </div>
        }
      />

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-zinc-500 font-medium">Total Orders</div>
          <div className="text-2xl font-bold mt-1 text-zinc-900 dark:text-zinc-100">
            {totalPos}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">
            Ordered (Awaiting)
          </div>
          <div className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">
            {orderedCount}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
            Partially Received
          </div>
          <div className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
            {partialCount}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            Completed (Received)
          </div>
          <div className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
            {receivedCount}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Filter by Supplier
          </label>
          <select
            value={selectedSupplierId}
            onChange={(e) => setSelectedSupplierId(e.target.value)}
            className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
          >
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Filter by Status
          </label>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ORDERED">Ordered</option>
            <option value="PARTIALLY_RECEIVED">Partially Received</option>
            <option value="RECEIVED">Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Purchases Data Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
        <DataTable
          columns={columns}
          data={purchases}
          searchKey="poNumber"
          searchPlaceholder="Search by PO number..."
        />
      </div>

      {/* CREATE PURCHASE ORDER MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Create Purchase Order
              </h2>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {createErrors.submit && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg">
                  {createErrors.submit}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Supplier *
                  </label>
                  <select
                    value={createSupplierId}
                    onChange={(e) => setCreateSupplierId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code}) - Lead: {s.leadTimeDays}d
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Expected Delivery Date
                  </label>
                  <input
                    type="date"
                    value={createExpectedAt}
                    onChange={(e) => setCreateExpectedAt(e.target.value)}
                    className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Notes
                </label>
                <textarea
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  placeholder="Special instructions or PO notes..."
                  rows={2}
                  className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              {/* Items Table */}
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                    Ordered Line Items
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddItemRow}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add Item
                  </Button>
                </div>

                <div className="space-y-2">
                  {createItems.map((item, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-12 gap-2 items-center bg-zinc-50 dark:bg-zinc-800/50 p-2 rounded-lg text-sm"
                    >
                      <div className="col-span-5">
                        <select
                          value={item.productId}
                          onChange={(e) =>
                            handleItemChange(index, 'productId', e.target.value)
                          }
                          className="w-full text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1.5"
                          required
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.001"
                            min="0.001"
                            value={item.orderedQtyKg}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'orderedQtyKg',
                                parseFloat(e.target.value) || 0,
                              )
                            }
                            placeholder="Qty (kg)"
                            className="w-full text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1.5 text-right font-mono"
                            required
                          />
                          <span className="text-xs text-zinc-500">kg</span>
                        </div>
                      </div>

                      <div className="col-span-3">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-zinc-500">Rs.</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={item.unitCost}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'unitCost',
                                parseFloat(e.target.value) || 0,
                              )
                            }
                            placeholder="Cost"
                            className="w-full text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1.5 text-right font-mono"
                            required
                          />
                        </div>
                      </div>

                      <div className="col-span-1 flex justify-end">
                        {createItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(index)}
                            className="text-rose-500 hover:text-rose-700 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-zinc-700 font-medium">
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    Grand Total:
                  </span>
                  <span className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Rs. {calculatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={submittingCreate}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingCreate}>
                  {submittingCreate ? 'Creating PO...' : 'Create Purchase Order'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIVE GOODS MODAL */}
      {receivePo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <PackageCheck className="h-5 w-5 text-emerald-600" />
                  Receive Goods — {receivePo.poNumber}
                </h2>
                <div className="text-xs text-zinc-500">
                  Supplier: {receivePo.supplier.name} ({receivePo.supplier.code})
                </div>
              </div>
              <button
                onClick={() => setReceivePo(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReceiveSubmit} className="space-y-4">
              {receiveError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg">
                  {receiveError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Delivery Discrepancy & Receiving Notes
                </label>
                <textarea
                  value={receiveNotes}
                  onChange={(e) => setReceiveNotes(e.target.value)}
                  placeholder="Record condition of delivery, damaged produce, short deliveries, or notes..."
                  rows={2}
                  className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
                    <tr>
                      <th className="p-2.5">Product</th>
                      <th className="p-2.5 text-right">Ordered (kg)</th>
                      <th className="p-2.5 text-right">Prev. Received</th>
                      <th className="p-2.5 text-right">Receive Now (kg)</th>
                      <th className="p-2.5 text-right">Unit Cost (Rs)</th>
                      <th className="p-2.5">Expiry Date</th>
                      <th className="p-2.5">Custom Batch #</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {receiveRows.map((row, idx) => (
                      <tr key={row.purchaseOrderItemId}>
                        <td className="p-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {row.productName}
                        </td>
                        <td className="p-2.5 text-right font-mono text-zinc-600 dark:text-zinc-400">
                          {row.orderedQtyKg.toFixed(3)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-zinc-600 dark:text-zinc-400">
                          {row.alreadyReceivedKg.toFixed(3)}
                        </td>
                        <td className="p-2.5 text-right">
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            value={row.receivedQtyKg}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setReceiveRows((prev) => {
                                const upd = [...prev];
                                upd[idx] = { ...upd[idx], receivedQtyKg: val };
                                return upd;
                              });
                            }}
                            className="w-24 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1 text-right font-mono"
                          />
                        </td>
                        <td className="p-2.5 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={row.unitCost}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setReceiveRows((prev) => {
                                const upd = [...prev];
                                upd[idx] = { ...upd[idx], unitCost: val };
                                return upd;
                              });
                            }}
                            className="w-20 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1 text-right font-mono"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="date"
                            value={row.expiryDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setReceiveRows((prev) => {
                                const upd = [...prev];
                                upd[idx] = { ...upd[idx], expiryDate: val };
                                return upd;
                              });
                            }}
                            className="text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1 font-mono"
                            required
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="text"
                            placeholder="Auto-generated"
                            value={row.batchNumber}
                            onChange={(e) => {
                              const val = e.target.value;
                              setReceiveRows((prev) => {
                                const upd = [...prev];
                                upd[idx] = { ...upd[idx], batchNumber: val };
                                return upd;
                              });
                            }}
                            className="w-28 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-1 font-mono"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReceivePo(null)}
                  disabled={submittingReceive}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submittingReceive}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submittingReceive ? 'Receiving & Creating Batches...' : 'Confirm Delivery Receipt'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW PO DETAILS MODAL */}
      {viewPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {viewPo.poNumber} Details
                </h2>
                <div className="text-xs text-zinc-500">
                  Supplier: {viewPo.supplier.name} | Created:{' '}
                  {new Date(viewPo.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => setViewPo(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-zinc-50 dark:bg-zinc-800/50 p-3 rounded-lg">
              <div>
                <span className="text-zinc-500">Status:</span>{' '}
                <span
                  className={`font-semibold px-2 py-0.5 rounded-full ${getStatusBadge(
                    viewPo.status,
                  )}`}
                >
                  {viewPo.status}
                </span>
              </div>
              <div>
                <span className="text-zinc-500">Total Cost:</span>{' '}
                <span className="font-bold text-zinc-900 dark:text-zinc-100">
                  Rs. {Number(viewPo.totalCost).toFixed(2)}
                </span>
              </div>
              {viewPo.orderedAt && (
                <div>
                  <span className="text-zinc-500">Ordered Date:</span>{' '}
                  <span>{new Date(viewPo.orderedAt).toLocaleDateString()}</span>
                </div>
              )}
              {viewPo.receivedAt && (
                <div>
                  <span className="text-zinc-500">Received Date:</span>{' '}
                  <span>{new Date(viewPo.receivedAt).toLocaleDateString()}</span>
                </div>
              )}
              {viewPo.notes && (
                <div className="col-span-2">
                  <span className="text-zinc-500">Notes:</span> {viewPo.notes}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                Order Items & Receiving Status
              </h3>
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
                    <tr>
                      <th className="p-2">Product</th>
                      <th className="p-2 text-right">Ordered</th>
                      <th className="p-2 text-right">Received</th>
                      <th className="p-2 text-right">Unit Cost</th>
                      <th className="p-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {viewPo.items.map((it) => (
                      <tr key={it.id}>
                        <td className="p-2 font-medium">
                          {it.product?.name || 'Product'}{' '}
                          <span className="text-zinc-400 font-mono">
                            ({it.product?.sku})
                          </span>
                        </td>
                        <td className="p-2 text-right font-mono">
                          {Number(it.orderedQtyKg).toFixed(3)} kg
                        </td>
                        <td className="p-2 text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                          {Number(it.receivedQtyKg).toFixed(3)} kg
                        </td>
                        <td className="p-2 text-right font-mono">
                          Rs. {Number(it.unitCost).toFixed(2)}
                        </td>
                        <td className="p-2 text-right font-mono font-bold">
                          Rs. {Number(it.lineTotal).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setViewPo(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
