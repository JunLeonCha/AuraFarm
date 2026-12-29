export interface Category {
  id: string;
  slug: string;
  name: string;
  isActive?: boolean;
}
export interface ProductImage {
  id?: string;
  url: string;
  altText: string;
  sortOrder?: number;
}
export interface Variant {
  id: string;
  sku: string;
  size?: string | null;
  finish?: string | null;
  priceCents: number;
  stockOnHand: number;
  stockReserved: number;
  availableStock: number;
  isActive: boolean;
}
export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  material: string;
  category: Category;
  categoryId?: string;
  images: ProductImage[];
  variants: Variant[];
  priceCents: number;
  isActive?: boolean;
  createdAt?: string;
}
export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'CUSTOMER' | 'ADMIN';
}
export interface AuthResponse {
  accessToken: string;
  user: User;
}
export interface CartLine {
  id: string;
  variantId: string;
  quantity: number;
  variant: Variant & { product: Pick<Product, 'id' | 'slug' | 'name' | 'images'> };
}
export interface ServerCart {
  id: string;
  items: CartLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}
export interface Address {
  id: string;
  firstName: string;
  lastName: string;
  line1: string;
  line2?: string | null;
  postalCode: string;
  city: string;
  countryCode: string;
  phone?: string | null;
  isDefault?: boolean;
}
export interface OrderItem {
  id: string;
  variantId: string;
  skuSnapshot: string;
  productNameSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
}
export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  totalCents: number;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  currency: string;
  addressSnapshot: Address;
  createdAt: string;
  items: OrderItem[];
  user?: User;
  payment?: { status: string } | null;
  statusHistory?: { toStatus: string; changedAt: string }[];
}
export const ORDER_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'En attente de paiement',
  PAID: 'Payée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée',
};
export function statusLabel(status: string): string {
  return ORDER_LABELS[status] ?? status;
}
export function availableStock(variant: Variant): number {
  return variant.availableStock ?? Math.max(0, variant.stockOnHand - variant.stockReserved);
}
