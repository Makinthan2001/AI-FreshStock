import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DataTable, ColumnDef } from '../data-table';

interface TestItem {
  id: string;
  name: string;
  category: string;
  stock: number;
}

const TEST_DATA: TestItem[] = [
  { id: '1', name: 'Carrot Local', category: 'Root', stock: 50 },
  { id: '2', name: 'Tomato Fresh', category: 'Fruit', stock: 35 },
  { id: '3', name: 'Red Onion', category: 'Bulb', stock: 80 },
  { id: '4', name: 'Cabbage Green', category: 'Brassica', stock: 20 },
];

const COLUMNS: ColumnDef<TestItem>[] = [
  { header: 'Product Name', accessorKey: 'name' },
  { header: 'Category', accessorKey: 'category' },
  { header: 'Stock (kg)', accessorKey: 'stock', align: 'right' },
];

describe('DataTable Component', () => {
  it('renders all table headers and row items correctly', () => {
    render(<DataTable data={TEST_DATA} columns={COLUMNS} />);

    expect(screen.getByText('Product Name')).toBeInTheDocument();
    expect(screen.getByText('Category')).toBeInTheDocument();
    expect(screen.getByText('Stock (kg)')).toBeInTheDocument();

    expect(screen.getByText('Carrot Local')).toBeInTheDocument();
    expect(screen.getByText('Tomato Fresh')).toBeInTheDocument();
    expect(screen.getByText('Red Onion')).toBeInTheDocument();
    expect(screen.getByText('Cabbage Green')).toBeInTheDocument();
  });

  it('filters rows based on search input query', () => {
    render(
      <DataTable
        data={TEST_DATA}
        columns={COLUMNS}
        searchKey="name"
        searchPlaceholder="Filter items..."
      />,
    );

    const input = screen.getByPlaceholderText('Filter items...');
    expect(input).toBeInTheDocument();

    // Type "carrot"
    fireEvent.change(input, { target: { value: 'carrot' } });

    expect(screen.getByText('Carrot Local')).toBeInTheDocument();
    expect(screen.queryByText('Tomato Fresh')).not.toBeInTheDocument();
    expect(screen.queryByText('Red Onion')).not.toBeInTheDocument();
  });

  it('renders empty state when search finds zero matches', () => {
    render(
      <DataTable
        data={TEST_DATA}
        columns={COLUMNS}
        searchKey="name"
        searchPlaceholder="Filter items..."
      />,
    );

    const input = screen.getByPlaceholderText('Filter items...');
    fireEvent.change(input, { target: { value: 'nonexistent vegetable' } });

    expect(screen.getByText('No matching records')).toBeInTheDocument();
    expect(
      screen.getByText('No results found for "nonexistent vegetable". Try a different search term.'),
    ).toBeInTheDocument();
  });

  it('renders custom empty title and description when dataset is completely empty', () => {
    render(
      <DataTable
        data={[]}
        columns={COLUMNS}
        emptyTitle="No inventory items"
        emptyDescription="Please add vegetables to stock."
      />,
    );

    expect(screen.getByText('No inventory items')).toBeInTheDocument();
    expect(screen.getByText('Please add vegetables to stock.')).toBeInTheDocument();
  });

  it('handles pagination when pageSize is smaller than data length', () => {
    render(<DataTable data={TEST_DATA} columns={COLUMNS} pageSize={2} />);

    // Page 1 should show Carrot and Tomato
    expect(screen.getByText('Carrot Local')).toBeInTheDocument();
    expect(screen.getByText('Tomato Fresh')).toBeInTheDocument();
    expect(screen.queryByText('Red Onion')).not.toBeInTheDocument();

    // Click Next page
    const nextBtn = screen.getByLabelText('Next page');
    fireEvent.click(nextBtn);

    // Page 2 should show Onion and Cabbage
    expect(screen.queryByText('Carrot Local')).not.toBeInTheDocument();
    expect(screen.getByText('Red Onion')).toBeInTheDocument();
    expect(screen.getByText('Cabbage Green')).toBeInTheDocument();
  });
});
