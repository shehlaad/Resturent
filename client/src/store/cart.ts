/** Cart state shared by the drawer, menu cards and checkout page. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine, MenuItem } from "@/lib/types";

interface CartState {
  lines: CartLine[];
  isOpen: boolean;
  add: (item: MenuItem, quantity?: number) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      isOpen: false,
      add: (item, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((line) => line.menuItemId === item.id);
          const lines = existing
            ? state.lines.map((line) =>
                line.menuItemId === item.id
                  ? { ...line, quantity: line.quantity + quantity }
                  : line,
              )
            : [
                ...state.lines,
                {
                  menuItemId: item.id,
                  name: item.name,
                  price: item.price,
                  image: item.image,
                  quantity,
                },
              ];
          return { lines, isOpen: true };
        }),
      remove: (id) => set((state) => ({ lines: state.lines.filter((line) => line.menuItemId !== id) })),
      setQuantity: (id, quantity) =>
        set((state) => ({
          lines:
            quantity <= 0
              ? state.lines.filter((line) => line.menuItemId !== id)
              : state.lines.map((line) =>
                  line.menuItemId === id ? { ...line, quantity } : line,
                ),
        })),
      clear: () => set({ lines: [] }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
    }),
    {
      name: "restaurant-cart",
      partialize: (state) => ({ lines: state.lines }),
      // Rehydrate after mount so server and first client render always match.
      skipHydration: true,
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, line) => sum + line.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) =>
  Math.round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;
