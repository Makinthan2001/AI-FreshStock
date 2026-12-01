import { apiClient } from './client';
import {
  Category,
  PaginatedResponse,
  PriceHistory,
  Product,
  Supplier,
} from './types';

// ==========================================
// CATEGORIES
// ==========================================

export interface CategoryFilterParams {
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
}

export async function getCategories(params?: CategoryFilterParams) {
  return apiClient<PaginatedResponse<Category>>('/categories', {
    params: {
      isActive: params?.isActive,
      search: params?.search,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function createCategory(data: CreateCategoryPayload) {
  return apiClient<Category>('/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCategory(id: string, data: UpdateCategoryPayload) {
  return apiClient<Category>(`/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function toggleCategoryActive(id: string, isActive: boolean) {
  return apiClient<Category>(`/categories/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

// ==========================================
// SUPPLIERS
// ==========================================

export interface SupplierFilterParams {
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateSupplierPayload {
  name: string;
  code: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  leadTimeDays: number;
}

export interface UpdateSupplierPayload {
  name?: string;
  code?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  leadTimeDays?: number;
}

export async function getSuppliers(params?: SupplierFilterParams) {
  return apiClient<PaginatedResponse<Supplier>>('/suppliers', {
    params: {
      isActive: params?.isActive,
      search: params?.search,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function createSupplier(data: CreateSupplierPayload) {
  return apiClient<Supplier>('/suppliers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateSupplier(id: string, data: UpdateSupplierPayload) {
  return apiClient<Supplier>(`/suppliers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function toggleSupplierActive(id: string, isActive: boolean) {
  return apiClient<Supplier>(`/suppliers/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

// ==========================================
// PRODUCTS & PRICE REVISION
// ==========================================

export interface ProductFilterParams {
  isActive?: boolean;
  categoryId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateProductPayload {
  name: string;
  sku: string;
  categoryId: string;
  sellingPrice: number;
  purchaseCost: number;
  shelfLifeDays: number;
  safetyStockKg?: number;
  minStockKg?: number;
  imageUrl?: string;
}

export interface UpdateProductPayload {
  name?: string;
  sku?: string;
  categoryId?: string;
  shelfLifeDays?: number;
  safetyStockKg?: number;
  minStockKg?: number;
  imageUrl?: string;
}

export interface ChangePricePayload {
  sellingPrice?: number;
  purchaseCost?: number;
  reason: string;
}

export async function getProducts(params?: ProductFilterParams) {
  return apiClient<PaginatedResponse<Product>>('/products', {
    params: {
      isActive: params?.isActive,
      categoryId: params?.categoryId,
      search: params?.search,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getProduct(id: string) {
  return apiClient<Product>(`/products/${id}`);
}

export async function createProduct(data: CreateProductPayload) {
  return apiClient<Product>('/products', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProduct(id: string, data: UpdateProductPayload) {
  return apiClient<Product>(`/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function changeProductPrice(id: string, data: ChangePricePayload) {
  return apiClient<{ product: Product; priceHistory: PriceHistory }>(
    `/products/${id}/price`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  );
}

export async function getProductPriceHistory(id: string) {
  return apiClient<{ product: Product; history: PriceHistory[] }>(
    `/products/${id}/price-history`,
  );
}

export async function toggleProductActive(id: string, isActive: boolean) {
  return apiClient<Product>(`/products/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export interface CloudinaryUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function getProductUploadSignature() {
  return apiClient<CloudinaryUploadSignature>('/products/upload-signature', {
    method: 'POST',
  });
}

export async function uploadProductImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, WEBP, or GIF image.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image size must be 5 MB or less.');
  }

  const sig = await getProductUploadSignature();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sig.apiKey);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('signature', sig.signature);
  formData.append('folder', sig.folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || 'Failed to upload image to Cloudinary');
  }

  return data.secure_url as string;
}

