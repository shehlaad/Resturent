"use client";

/** AURELIA Supabase data layer. All access uses the anon client and RLS. */
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { karachiToday, slugify } from "@/lib/format";
import type {
  AdminCoupon,
  AdminMessage,
  AdminOrder,
  AdminReservation,
  AppProfile,
  Category,
  MenuItem,
  OrderReceipt,
  OrderLine,
  Reservation,
  SiteSettings,
  StatusEvent,
  TrackedOrder,
} from "@/lib/types";

type Row = Record<string, any>; // Supabase returns untyped rows without generated types.

function guard() {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Add your anon key to client/.env.local.");
  }
}

function toRows(data: unknown): Row[] {
  return Array.isArray(data) ? (data as Row[]) : [];
}

function toRow(data: unknown): Row | null {
  return data && typeof data === "object" ? (data as Row) : null;
}

function ok<T>(data: T, error: { message: string } | null): T {
  if (error) throw new Error(error.message);
  return data;
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function mapCategory(row: Row): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: row.description ? String(row.description) : null,
    image: row.image_url ? String(row.image_url) : null,
    sortOrder: asNumber(row.sort_order),
  };
}

function mapMenuItem(row: Row): MenuItem {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ""),
    price: asNumber(row.price),
    image: row.image_url ? String(row.image_url) : null,
    isAvailable: Boolean(row.is_available),
    isVeg: Boolean(row.is_veg),
    tags: Array.isArray(row.tags)
      ? row.tags.map(String)
      : [
          ...(row.is_featured ? ["featured"] : []),
          ...(row.is_spicy ? ["spicy"] : []),
          ...(row.is_halal ? ["halal"] : []),
        ],
    featured: Boolean(row.is_featured),
    categoryId: String(row.category_id),
    category: row.categories ? mapCategory(row.categories as Row) : undefined,
  };
}

function mapOrder(row: Row): AdminOrder {
  const items: OrderLine[] = toRows(row.order_items).map((item) => ({
    id: String(item.id),
    name: String(item.name),
    image: item.image_url ? String(item.image_url) : null,
    price: asNumber(item.price),
    quantity: asNumber(item.quantity, 1),
    menuItemId: item.menu_item_id ? String(item.menu_item_id) : "",
  }));

  const history: StatusEvent[] = toRows(row.order_status_history)
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    .map((event) => ({
      id: String(event.id),
      status: String(event.status),
      notes: String(event.notes ?? ""),
      createdAt: String(event.created_at),
    }));

  return {
    id: String(row.id),
    orderNo: String(row.order_no),
    customerName: String(row.customer_name ?? "Guest"),
    customerPhone: String(row.customer_phone ?? ""),
    customerEmail: String(row.customer_email ?? ""),
    address: String(row.address ?? ""),
    notes: String(row.notes ?? ""),
    orderType: String(row.order_type ?? "delivery"),
    status: String(row.status ?? "pending"),
    subtotal: asNumber(row.subtotal),
    discount: asNumber(row.discount),
    deliveryFee: asNumber(row.delivery_fee),
    tax: asNumber(row.tax),
    total: asNumber(row.total),
    paymentMethod: String(row.payment_method ?? "cash"),
    paymentStatus: String(row.payment_status ?? "pending"),
    couponCode: String(row.coupon_code ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
    items,
    history,
  };
}

function mapReservation(row: Row): AdminReservation {
  const date = String(row.reservation_date ?? "");
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    date,
    time: String(row.reservation_time ?? "").slice(0, 5),
    guests: asNumber(row.guests, 2),
    status: String(row.status ?? "pending"),
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at ?? ""),
    reservationDate: date,
    reservationTime: String(row.reservation_time ?? "").slice(0, 5),
  };
}

function mapMessage(row: Row): AdminMessage {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone ?? ""),
    subject: String(row.subject ?? ""),
    message: String(row.message),
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at),
  };
}

function mapCoupon(row: Row): AdminCoupon {
  return {
    id: String(row.id),
    code: String(row.code),
    description: String(row.description ?? ""),
    type: row.type === "percent" ? "percent" : "fixed",
    value: asNumber(row.value),
    minOrder: asNumber(row.min_order),
    usageLimit: row.usage_limit == null ? null : asNumber(row.usage_limit),
    usedCount: asNumber(row.used_count),
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    active: Boolean(row.active),
  };
}

/* ---- Public site --------------------------------------------------------- */

export async function getMenu(): Promise<{ categories: Category[]; items: MenuItem[] }> {
  guard();
  const [categories, items] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select("*, categories(*)")
      .eq("is_available", true)
      .order("sort_order", { ascending: true }),
  ]);

  if (categories.error) throw new Error(categories.error.message);
  if (items.error) throw new Error(items.error.message);

  const categoryRows = toRows(categories.data);
  const itemRows = toRows(items.data).map((row) => {
    if (!row.categories) {
      const matched = categoryRows.find((category) => String(category.id) === String(row.category_id));
      return { ...row, categories: matched ?? null };
    }
    return row;
  });

  return {
    categories: categoryRows.map(mapCategory),
    items: itemRows.map(mapMenuItem),
  };
}

export async function getMenuItem(id: string): Promise<MenuItem | null> {
  guard();
  const { data, error } = await supabase
    .from("menu_items")
    .select("*, categories(*)")
    .eq("id", id)
    .eq("is_available", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = toRow(data);
  return row ? mapMenuItem(row) : null;
}

export async function getSiteSettings(): Promise<Partial<SiteSettings>> {
  guard();
  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", [
      "restaurant_name", "whatsapp_number", "currency", "restaurant_open",
      "free_delivery_over", "delivery_fee", "tax_percent", "opening_hours",
      "restaurant_address", "restaurant_email",
    ]);
  if (error) throw new Error(error.message);
  const result: Record<string, unknown> = {};
  for (const row of toRows(data)) result[String(row.key)] = row.value;
  return result as Partial<SiteSettings>;
}

export async function getApprovedReviews(): Promise<{ id: string; rating: number; comment: string; customer_name: string }[]> {
  guard();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, rating, comment, customer_name")
    .eq("is_approved", true)
    .order("created_at", { ascending: false })
    .limit(6);
  if (error) throw new Error(error.message);
  return toRows(data).map((row) => ({
    id: String(row.id),
    rating: asNumber(row.rating),
    comment: String(row.comment),
    customer_name: String(row.customer_name ?? "Guest"),
  }));
}

export interface CreateOrderPayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  address?: string;
  notes?: string;
  order_type: "delivery" | "takeaway" | "dine_in";
  payment_method: "cash" | "card" | "whatsapp";
  coupon_code?: string;
  items: { menu_item_id: string; quantity: number }[];
}

export async function createGuestOrder(payload: CreateOrderPayload): Promise<OrderReceipt> {
  guard();
  if (payload.items.length === 0) throw new Error("Your bag is empty.");
  if (!/^[0-9+() -]{7,20}$/.test(payload.customer_phone)) {
    throw new Error("Enter a valid phone number.");
  }
  const { data, error } = await supabase.rpc("create_order", { payload });
  return ok(data as OrderReceipt, error);
}

export async function trackGuestOrder(orderNo: string, phone: string): Promise<TrackedOrder> {
  guard();
  if (!orderNo.trim() || !phone.trim()) throw new Error("Enter both the order number and phone.");
  const { data, error } = await supabase.rpc("track_order", {
    p_order_no: orderNo.trim(),
    p_phone: phone.trim(),
  });
  return ok(data as TrackedOrder, error);
}

export async function createReservation(input: {
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  notes?: string;
}): Promise<Reservation> {
  guard();
  if (input.name.trim().length < 2) throw new Error("Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Error("Enter a valid email.");
  if (!/^[0-9+() -]{7,20}$/.test(input.phone)) throw new Error("Enter a valid phone number.");
  if (!input.date || input.date < karachiToday()) throw new Error("Choose a future date.");
  if (!input.time) throw new Error("Choose a time.");
  if (!Number.isInteger(input.guests) || input.guests < 1 || input.guests > 20) {
    throw new Error("Guests must be between 1 and 20.");
  }

  const { data, error } = await supabase
    .from("reservations")
    .insert({
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      reservation_date: input.date,
      reservation_time: input.time,
      guests: input.guests,
      status: "pending",
      notes: (input.notes ?? "").trim(),
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  const row = toRow(data) as Row;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    date: String(row.reservation_date),
    time: String(row.reservation_time).slice(0, 5),
    guests: asNumber(row.guests),
    status: String(row.status),
    notes: row.notes ? String(row.notes) : null,
    createdAt: String(row.created_at),
  };
}

export async function sendContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<void> {
  guard();
  if (input.name.trim().length < 2) throw new Error("Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Error("Enter a valid email.");
  if (input.message.trim().length < 5) throw new Error("Message is too short.");
  if (input.message.length > 2000) throw new Error("Message must be 2000 characters or fewer.");

  const { error } = await supabase.from("contact_messages").insert({
    name: input.name.trim(),
    email: input.email.trim(),
    phone: (input.phone ?? "").trim(),
    subject: (input.subject ?? "").trim(),
    message: input.message.trim(),
    is_read: false,
  });
  if (error) throw new Error(error.message);
}

/* ---- Auth / profiles ----------------------------------------------------- */

export async function signIn(email: string, password: string): Promise<AppProfile | null> {
  guard();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, name, email, phone, role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  if (!profile) return null;
  const row = profile as Row;
  const role = String(row.role);
  return {
    id: String(row.id),
    name: String(row.full_name || row.name || user.email?.split("@")[0] || "User"),
    email: String(row.email || user.email || email),
    phone: String(row.phone ?? ""),
    role: role === "admin" || role === "kitchen" ? role : "customer",
  };
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

/* ---- Admin: orders ------------------------------------------------------- */

export async function getAdminOrders(): Promise<AdminOrder[]> {
  guard();
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*), order_status_history(*)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return toRows(data).map(mapOrder);
}

export async function updateOrderStatus(id: string, status: string): Promise<void> {
  guard();
  const { error } = await supabase.from("orders").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function setPaymentStatus(id: string, paymentStatus: string): Promise<void> {
  guard();
  const { error } = await supabase.from("orders").update({ payment_status: paymentStatus }).eq("id", id);
  if (error) throw new Error(error.message);
}

export function subscribeToOrders(onChange: (payload: unknown) => void): () => void {
  const channel = supabase
    .channel("aurelia-live-orders")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      (payload) => onChange(payload),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/* ---- Admin: categories and menu ----------------------------------------- */

export async function getAdminCategories(): Promise<Category[]> {
  guard();
  const { data, error } = await supabase.from("categories").select("*").order("sort_order");
  if (error) throw new Error(error.message);
  return toRows(data).map(mapCategory);
}

export async function saveCategory(input: {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  image_url?: string;
  sort_order?: number;
  is_active?: boolean;
}): Promise<void> {
  guard();
  if (!input.name.trim()) throw new Error("Category name is required.");
  const record = {
    name: input.name.trim(),
    slug: input.slug?.trim() || slugify(input.name),
    description: input.description ?? "",
    image_url: input.image_url ?? "",
    sort_order: asNumber(input.sort_order),
    is_active: input.is_active ?? true,
    updated_at: new Date().toISOString(),
  };
  const query = input.id
    ? supabase.from("categories").update(record).eq("id", input.id)
    : supabase.from("categories").insert(record);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function deleteCategory(id: string): Promise<void> {
  guard();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminMenuItems(): Promise<MenuItem[]> {
  guard();
  const { data, error } = await supabase
    .from("menu_items")
    .select("*, categories(*)")
    .order("sort_order");
  if (error) throw new Error(error.message);
  return toRows(data).map(mapMenuItem);
}

export interface MenuItemInput {
  id?: string;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  is_available?: boolean;
  is_veg?: boolean;
  is_spicy?: boolean;
  is_halal?: boolean;
  is_featured?: boolean;
  calories?: number;
  prep_time_min?: number;
  sort_order?: number;
}

export async function saveMenuItem(input: MenuItemInput): Promise<void> {
  guard();
  if (!input.category_id) throw new Error("Choose a category.");
  if (!input.name.trim()) throw new Error("Item name is required.");
  if (!Number.isFinite(input.price) || input.price < 0) throw new Error("Enter a valid price.");
  const record = {
    category_id: input.category_id,
    name: input.name.trim(),
    slug: slugify(`${input.name}-${input.id ?? Date.now()}`),
    description: input.description ?? "",
    price: input.price,
    image_url: input.image_url ?? "",
    is_available: input.is_available ?? true,
    is_veg: input.is_veg ?? false,
    is_spicy: input.is_spicy ?? false,
    is_halal: input.is_halal ?? false,
    is_featured: input.is_featured ?? false,
    calories: asNumber(input.calories),
    prep_time_min: asNumber(input.prep_time_min),
    sort_order: asNumber(input.sort_order),
    updated_at: new Date().toISOString(),
  };
  const query = input.id
    ? supabase.from("menu_items").update(record).eq("id", input.id)
    : supabase.from("menu_items").insert(record);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function deleteMenuItem(id: string): Promise<void> {
  guard();
  const { error } = await supabase.from("menu_items").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function uploadMenuImage(file: File): Promise<string> {
  guard();
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) throw new Error("Use a JPEG, PNG or WebP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be 5MB or smaller.");
  const extension = file.name.split(".").pop()?.toLowerCase() || "webp";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await supabase.storage.from("menu-images").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
  return data.publicUrl;
}

/* ---- Admin: reservations, messages, coupons ----------------------------- */

export async function getAdminReservations(): Promise<AdminReservation[]> {
  guard();
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .order("reservation_date", { ascending: false });
  if (error) throw new Error(error.message);
  return toRows(data).map(mapReservation);
}

export async function updateReservationStatus(id: string, status: string): Promise<void> {
  guard();
  const { error } = await supabase
    .from("reservations")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteReservation(id: string): Promise<void> {
  guard();
  const { error } = await supabase.from("reservations").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminMessages(): Promise<AdminMessage[]> {
  guard();
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return toRows(data).map(mapMessage);
}

export async function markMessageRead(id: string, isRead = true): Promise<void> {
  guard();
  const { error } = await supabase.from("contact_messages").update({ is_read: isRead }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteMessage(id: string): Promise<void> {
  guard();
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  guard();
  const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return toRows(data).map(mapCoupon);
}

export async function saveCoupon(input: Partial<AdminCoupon> & { code: string }): Promise<void> {
  guard();
  if (!input.code.trim()) throw new Error("Coupon code is required.");
  const record = {
    code: input.code.trim().toUpperCase(),
    description: input.description ?? "",
    type: input.type ?? "fixed",
    value: asNumber(input.value),
    min_order: asNumber(input.minOrder),
    usage_limit: input.usageLimit ?? null,
    used_count: asNumber(input.usedCount),
    expires_at: input.expiresAt || null,
    active: input.active ?? true,
  };
  const query = input.id
    ? supabase.from("coupons").update(record).eq("id", input.id)
    : supabase.from("coupons").insert(record);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function deleteCoupon(id: string): Promise<void> {
  guard();
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ---- Admin: staff, settings, reports ------------------------------------ */

export async function getProfiles(): Promise<AppProfile[]> {
  guard();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, name, email, phone, role")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return toRows(data).map((row) => ({
    id: String(row.id),
    name: String(row.full_name || row.name || row.email || "User"),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    role: ["admin", "kitchen"].includes(String(row.role)) ? (row.role as AppProfile["role"]) : "customer",
  }));
}

export async function setProfileRole(id: string, role: AppProfile["role"]): Promise<void> {
  guard();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminSettings(): Promise<Partial<SiteSettings>> {
  return getSiteSettings();
}

export async function updateSetting(key: string, value: unknown): Promise<void> {
  guard();
  const { error } = await supabase
    .from("site_settings")
    .update({ value, updated_at: new Date().toISOString() })
    .eq("key", key);
  if (error) throw new Error(error.message);
}

export async function getCustomers(): Promise<{ email: string; name: string; orders: number; revenue: number }[]> {
  const orders = await getAdminOrders();
  const grouped = new Map<string, { email: string; name: string; orders: number; revenue: number }>();
  for (const order of orders) {
    const key = order.customerEmail || order.customerPhone || "guest";
    const current = grouped.get(key) ?? { email: key, name: order.customerName, orders: 0, revenue: 0 };
    current.orders += 1;
    current.revenue += order.total;
    grouped.set(key, current);
  }
  return [...grouped.values()].sort((a, b) => b.revenue - a.revenue);
}
