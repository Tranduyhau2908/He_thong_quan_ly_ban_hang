import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

const CART_KEY = 'tiem_nho_cart_v1';
const CUSTOMER_KEY = 'tiem_nho_customer_v1';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [customerProfile, setCustomerProfile] = useState(() => {
    try {
      const raw = localStorage.getItem(CUSTOMER_KEY);
      return raw ? JSON.parse(raw) : { fullName: '', phone: '', address: '' };
    } catch {
      return { fullName: '', phone: '', address: '' };
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customerProfile));
  }, [customerProfile]);

  const addItem = useCallback((product, qty = 1) => {
    const safeQty = Math.max(1, parseInt(qty, 10) || 1);
    let added = true;
    let maxReached = false;

    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        const next = existing.quantity + safeQty;
        if (next > product.stockQuantity) {
          maxReached = true;
          added = false;
          return prev.map((i) =>
            i.product.id === product.id
              ? { ...i, product, quantity: Math.max(1, product.stockQuantity) }
              : i
          );
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, product, quantity: next } : i
        );
      }
      if (product.stockQuantity <= 0) {
        added = false;
        return prev;
      }
      return [...prev, { product, quantity: Math.min(safeQty, product.stockQuantity) }];
    });

    return { added, maxReached };
  }, []);

  const updateQuantity = useCallback((productId, nextQty) => {
    const parsed = parseInt(nextQty, 10);
    setItems((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        if (Number.isNaN(parsed) || parsed < 1) return { ...item, quantity: 1 };
        const clamped = Math.min(parsed, Math.max(1, item.product.stockQuantity));
        return { ...item, quantity: clamped };
      })
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const saveCustomerProfile = useCallback((profile) => {
    setCustomerProfile((prev) => ({ ...prev, ...profile }));
  }, []);

  const clearCustomerProfile = useCallback(() => {
    setCustomerProfile({ fullName: '', phone: '', address: '' });
  }, []);

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.product.salePrice) * item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        customerProfile,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        saveCustomerProfile,
        clearCustomerProfile,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
