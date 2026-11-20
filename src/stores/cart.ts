import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  storefrontApiRequest,
  type ShopifyProduct,
  type ShopifyVariant,
} from "@/lib/shopify-storefront";

export interface CartItem {
  lineId: string;
  product: ShopifyProduct;
  variant: ShopifyVariant;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  cartId: string | null;
  checkoutUrl: string | null;
  isLoading: boolean;
  error: string | null;
  addItem: (product: ShopifyProduct, variant: ShopifyVariant) => Promise<void>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => void;
  syncCart: () => Promise<void>;
}

const CART_CREATE = `
  mutation CreateCart($input: CartInput!) {
    cartCreate(input: $input) {
      cart { id checkoutUrl lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } } }
      userErrors { field message }
    }
  }
`;

const CART_ADD = `
  mutation AddCartLines($cartId: ID!, $lines: [CartLineInput!]!) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart { id checkoutUrl lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } } }
      userErrors { field message }
    }
  }
`;

const CART_UPDATE = `
  mutation UpdateCartLines($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { id checkoutUrl } userErrors { field message } }
  }
`;

const CART_REMOVE = `
  mutation RemoveCartLines($cartId: ID!, $lineIds: [ID!]!) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { id checkoutUrl } userErrors { field message } }
  }
`;

const CART_QUERY = `query GetCart($id: ID!) { cart(id: $id) { id totalQuantity } }`;

function formatCheckoutUrl(value: string) {
  const url = new URL(value);
  url.searchParams.set("channel", "online_store");
  return url.toString();
}

function verifyMutation(result: { userErrors: Array<{ message: string }> }) {
  if (result.userErrors.length > 0) {
    throw new Error(result.userErrors.map((error) => error.message).join(", "));
  }
}

function createCartItem(
  product: ShopifyProduct,
  variant: ShopifyVariant,
  lineId: string,
  quantity = 1,
): CartItem {
  return { product, variant, lineId, quantity };
}

function usePersistedCart(set: (partial: Partial<CartState>) => void, get: () => CartState) {
  return {
    items: [],
    cartId: null,
    checkoutUrl: null,
    isLoading: false,
    error: null,
    addItem: async (product: ShopifyProduct, variant: ShopifyVariant) => {
      if (!variant.availableForSale) {
        set({ error: "This piece is not available right now." });
        return;
      }
      set({ isLoading: true, error: null });
      try {
        const existing = get().items.find((item) => item.variant.id === variant.id);
        const quantity = (existing?.quantity ?? 0) + 1;
        if (!get().cartId) {
          const result = await storefrontApiRequest<{
            cartCreate: {
              cart: {
                id: string;
                checkoutUrl: string;
                lines: { edges: Array<{ node: { id: string; merchandise: { id: string } } }> };
              } | null;
              userErrors: Array<{ message: string }>;
            };
          }>(CART_CREATE, { input: { lines: [{ quantity: 1, merchandiseId: variant.id }] } });
          verifyMutation(result.cartCreate);
          const cart = result.cartCreate.cart;
          const line = cart?.lines.edges.find((edge) => edge.node.merchandise.id === variant.id);
          if (!cart || !line) throw new Error("The cart could not be created. Please try again.");
          set({
            cartId: cart.id,
            checkoutUrl: formatCheckoutUrl(cart.checkoutUrl),
            items: [createCartItem(product, variant, line.node.id)],
          });
        } else if (existing) {
          const result = await storefrontApiRequest<{
            cartLinesUpdate: {
              cart: { id: string; checkoutUrl: string } | null;
              userErrors: Array<{ message: string }>;
            };
          }>(CART_UPDATE, {
            cartId: get().cartId,
            lines: [{ id: existing.lineId, quantity }],
          });
          verifyMutation(result.cartLinesUpdate);
          set({
            checkoutUrl: result.cartLinesUpdate.cart
              ? formatCheckoutUrl(result.cartLinesUpdate.cart.checkoutUrl)
              : get().checkoutUrl,
            items: get().items.map((item) =>
              item.variant.id === variant.id ? { ...item, quantity } : item,
            ),
          });
        } else {
          const result = await storefrontApiRequest<{
            cartLinesAdd: {
              cart: {
                checkoutUrl: string;
                lines: { edges: Array<{ node: { id: string; merchandise: { id: string } } }> };
              } | null;
              userErrors: Array<{ message: string }>;
            };
          }>(CART_ADD, {
            cartId: get().cartId,
            lines: [{ quantity: 1, merchandiseId: variant.id }],
          });
          verifyMutation(result.cartLinesAdd);
          const cart = result.cartLinesAdd.cart;
          const line = cart?.lines.edges.find((edge) => edge.node.merchandise.id === variant.id);
          if (!cart || !line) throw new Error("This piece could not be added. Please try again.");
          set({
            checkoutUrl: formatCheckoutUrl(cart.checkoutUrl),
            items: [...get().items, createCartItem(product, variant, line.node.id)],
          });
        }
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Please try again." });
      } finally {
        set({ isLoading: false });
      }
    },
    updateQuantity: async (variantId: string, quantity: number) => {
      const item = get().items.find((entry) => entry.variant.id === variantId);
      const cartId = get().cartId;
      if (!item || !cartId) return;
      if (quantity <= 0) return get().removeItem(variantId);
      set({ isLoading: true, error: null });
      try {
        const result = await storefrontApiRequest<{
          cartLinesUpdate: {
            cart: { id: string; checkoutUrl: string } | null;
            userErrors: Array<{ message: string }>;
          };
        }>(CART_UPDATE, { cartId, lines: [{ id: item.lineId, quantity }] });
        verifyMutation(result.cartLinesUpdate);
        set({
          checkoutUrl: result.cartLinesUpdate.cart
            ? formatCheckoutUrl(result.cartLinesUpdate.cart.checkoutUrl)
            : get().checkoutUrl,
          items: get().items.map((entry) =>
            entry.variant.id === variantId ? { ...entry, quantity } : entry,
          ),
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Please try again." });
      } finally {
        set({ isLoading: false });
      }
    },
    removeItem: async (variantId: string) => {
      const item = get().items.find((entry) => entry.variant.id === variantId);
      const cartId = get().cartId;
      if (!item || !cartId) return;
      set({ isLoading: true, error: null });
      try {
        const result = await storefrontApiRequest<{
          cartLinesRemove: {
            cart: { id: string; checkoutUrl: string } | null;
            userErrors: Array<{ message: string }>;
          };
        }>(CART_REMOVE, { cartId, lineIds: [item.lineId] });
        verifyMutation(result.cartLinesRemove);
        const items = get().items.filter((entry) => entry.variant.id !== variantId);
        set(
          items.length === 0
            ? { items, cartId: null, checkoutUrl: null }
            : {
                items,
                checkoutUrl: result.cartLinesRemove.cart
                  ? formatCheckoutUrl(result.cartLinesRemove.cart.checkoutUrl)
                  : get().checkoutUrl,
              },
        );
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Please try again." });
      } finally {
        set({ isLoading: false });
      }
    },
    clearCart: () => set({ items: [], cartId: null, checkoutUrl: null, error: null }),
    syncCart: async () => {
      const cartId = get().cartId;
      if (!cartId) return;
      try {
        const result = await storefrontApiRequest<{
          cart: { id: string; totalQuantity: number } | null;
        }>(CART_QUERY, { id: cartId });
        if (!result.cart || result.cart.totalQuantity === 0) get().clearCart();
      } catch {
        // Keep the saved cart when the storefront cannot be reached temporarily.
      }
    },
  } satisfies Omit<CartState, keyof CartState> & Partial<CartState>;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => usePersistedCart(set, get) as CartState,
    {
      name: "karukaj-shopify-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, cartId: state.cartId, checkoutUrl: state.checkoutUrl }),
      skipHydration: true,
    },
  ),
);