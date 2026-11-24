/** Prisma Decimals become plain numbers so JSON clients can do arithmetic. */
import type {
  Category,
  MenuItem,
  Order,
  OrderItem,
  Payment,
  Reservation,
  Review,
  Table,
  User,
} from "@prisma/client";

type MenuItemRow = MenuItem & { category?: Category | null };
type OrderRow = Order & {
  items?: OrderItem[];
  payment?: Payment | null;
  user?: Partial<Pick<User, "id" | "name" | "email">> | null;
  table?: Table | null;
};

export const menuItemDto = (item: MenuItemRow) => ({
  ...item,
  price: Number(item.price),
});

export const orderDto = (order: OrderRow) => ({
  ...order,
  subtotal: Number(order.subtotal),
  discount: Number(order.discount),
  deliveryFee: Number(order.deliveryFee),
  tax: Number(order.tax),
  total: Number(order.total),
  items: (order.items ?? []).map((line) => ({ ...line, price: Number(line.price) })),
  payment: order.payment
    ? { ...order.payment, amount: Number(order.payment.amount) }
    : null,
});

export const tableDto = (table: Table) => table;

export const reservationDto = (reservation: Reservation) => reservation;

export const reviewDto = (review: Review & { user?: Pick<User, "name"> | null }) => review;

export const userDto = (user: Pick<User, "id" | "name" | "email" | "role" | "phone">) => user;
