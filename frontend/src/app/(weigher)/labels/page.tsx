'use client';

import React from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Printer, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LabelRecord {
  id: string;
  labelNumber: string;
  productName: string;
  weightKg: string;
  status: 'PRINTED' | 'SCANNED' | 'SOLD' | 'VOID';
  createdAt: string;
}

const SAMPLE_LABELS: LabelRecord[] = [
  {
    id: '1',
    labelNumber: 'LBL-20261020-001',
    productName: 'Carrot Local',
    weightKg: '1.250 kg',
    status: 'SOLD',
    createdAt: 'Today, 09:15 AM',
  },
  {
    id: '2',
    labelNumber: 'LBL-20261020-002',
    productName: 'Tomato Fresh',
    weightKg: '0.850 kg',
    status: 'PRINTED',
    createdAt: 'Today, 09:22 AM',
  },
  {
    id: '3',
    labelNumber: 'LBL-20261020-003',
    productName: 'Red Onion',
    weightKg: '2.100 kg',
    status: 'SCANNED',
    createdAt: 'Today, 09:35 AM',
  },
];

export default function LabelHistoryPage() {
  const columns: ColumnDef<LabelRecord>[] = [
    {
      header: 'Label ID',
      accessorKey: 'labelNumber',
      cell: (row) => (
        <span className="font-mono font-medium text-xs text-foreground flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5 text-emerald-400" />
          {row.labelNumber}
        </span>
      ),
    },
    {
      header: 'Product',
      accessorKey: 'productName',
      cell: (row) => <span className="font-semibold text-foreground">{row.productName}</span>,
    },
    {
      header: 'Weight',
      accessorKey: 'weightKg',
      cell: (row) => <span className="font-mono text-xs">{row.weightKg}</span>,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (row) => {
        const style = {
          PRINTED: 'bg-[#FFE2C3] text-[#4A3B2C] border-[#E8D4C6]',
          SCANNED: 'bg-[#E8D4C6] text-[#22262A] border-[#B7BCBF]',
          SOLD: 'bg-[#CDD5C6] text-[#2B382D] border-[#B7BCBF]',
          VOID: 'bg-rose-50 text-rose-700 border-rose-200',
        }[row.status];
        return (
          <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${style}`}>
            {row.status}
          </span>
        );
      },
    },
    {
      header: 'Created At',
      accessorKey: 'createdAt',
      cell: (row) => <span className="text-xs text-muted-foreground">{row.createdAt}</span>,
    },
    {
      header: 'Action',
      cell: () => (
        <Button variant="outline" size="sm" disabled className="h-7 px-2 text-xs flex items-center gap-1">
          <Printer className="w-3 h-3" />
          Reprint
        </Button>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <PageHeader
        title="My Label History"
        description="Inspect and reprint QR labels generated during your active shift. Restricted to own records (IDOR protected)."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#CDD5C6] border border-[#B7BCBF] text-[#2B382D] font-mono font-bold">
            OWN RECORDS ONLY
          </span>
        }
      />

      <DataTable
        data={SAMPLE_LABELS}
        columns={columns}
        searchKey="productName"
        searchPlaceholder="Filter by product name..."
        emptyTitle="No labels generated yet"
        emptyDescription="Labels generated at the weighing station will appear here."
      />
    </div>
  );
}
