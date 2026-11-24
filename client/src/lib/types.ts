export type Role = "CUSTOMER" | "ADMIN" | "STAFF";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";
export type OrderType = "DINE_IN" | "TAKEAWAY" | "DELIVERY";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isVeg: boolean;
  tags: string[];
  featured: boolean;
  categoryId: string;
  category?: Category;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
}

export interface CartLine {
  menuItemId: string;
  name: string;
  price: number;
  image: string | null;
  quantity: number;
}

export interface OrderLine {
  id: string;
  name: string;
  image: string | null;
  price: number;
  quantity: number;
  menuItemId: string;
}

export interface Order {
  id: string;
  orderNumber: number;
  userId: string;
  status: OrderStatus;
  type: OrderType;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  address: string | null;
  phone: string | null;
  notes: string | null;
  couponCode: string | null;
  tableId: string | null;
  items: OrderLine[];
  payment: { id: string; method: string; status: string; amount: number } | null;
  user?: { id?: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user?: { name: string };
}

export interface Reservation {
  id: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  status: string;
  notes: string | null;
  createdAt: string;
}

export interface RestaurantTable {
  id: string;
  number: number;
  seats: number;
  location: string | null;
  status: string;
}

export interface Coupon {
  code: string;
  description: string | null;
  type: "PERCENT" | "FIXED";
  value: number;
  minOrder: number;
}

export interface AdminStats {
  totalOrders: number;
  totalRevenue: number;
  averageOrder: number;
  users: number;
  tables: number;
  ordersByStatus: { status: OrderStatus; count: number }[];
  topItems: { name: string; quantity: number }[];
  dailySales: { date: string; sales: number }[];
}

/* ---- Supabase / AURELIA types ------------------------------------------- */

export type AppRole = "customer" | "admin" | "kitchen";

export interface AppProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: AppRole;
}

export interface OrderReceipt {
  id: string;
  order_no: string;
  status: string;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  tax: number;
  total: number;
}

export interface TrackedOrderItem {
  name: string;
  quantity: number;
  price: number;
  line_total: number;
}

export interface TrackedOrder {
  found: boolean;
  id?: string;
  order_no?: string;
  status?: string;
  total?: number;
  subtotal?: number;
  delivery_fee?: number;
  discount?: number;
  payment_status?: string;
  customer_name?: string;
  created_at?: string;
  items?: TrackedOrderItem[];
}

export interface StatusEvent {
  id: string;
  status: string;
  notes: string;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  notes: string;
  orderType: string;
  status: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  couponCode: string;
  createdAt: string;
  updatedAt: string;
  items: OrderLine[];
  history: StatusEvent[];
}

export interface AdminCoupon {
  id: string;
  code: string;
  description: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
}

export interface AdminReservation extends Reservation {
  reservationDate: string;
  reservationTime: string;
}

export interface AdminMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SiteSettings {
  restaurant_name: string;
  whatsapp_number: string;
  currency: string;
  restaurant_open: boolean;
  free_delivery_over: number;
  delivery_fee: number;
  tax_percent: number;
  opening_hours: Record<string, string>;
  restaurant_address: string;
  restaurant_email: string;
}
