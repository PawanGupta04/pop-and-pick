import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'pop-pick-cart';

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { items: {}, boothId: null, boothName: '', orderMode: 'preorder' };
    const parsed = JSON.parse(raw);
    return {
      items: parsed.items || {},
      boothId: parsed.boothId || null,
      boothName: parsed.boothName || '',
      orderMode: parsed.orderMode === 'onsite' ? 'onsite' : 'preorder',
    };
  } catch {
    return { items: {}, boothId: null, boothName: '', orderMode: 'preorder' };
  }
}

export function CartProvider({ children }) {
  const initial = useMemo(loadInitialCart, []);
  const [cart, setCart] = useState(initial.items);
  const [activeBoothId, setActiveBoothId] = useState(initial.boothId);
  const [activeBoothName, setActiveBoothName] = useState(initial.boothName);
  const [orderMode, setOrderMode] = useState(initial.orderMode);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({
          items: cart,
          boothId: activeBoothId,
          boothName: activeBoothName,
          orderMode,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [cart, activeBoothId, activeBoothName, orderMode]);

  const addItem = (item, boothId, boothName = '') => {
    if (!item || !item.inStock || !boothId) return;
    setCart((prev) => {
      const existingBoothId = Object.values(prev)[0]?.boothId;
      const base = existingBoothId && existingBoothId !== boothId ? {} : prev;
      const currentQty = base[item.id]?.qty || 0;
      if (item.stock !== undefined && currentQty >= item.stock) return base;
      return {
        ...base,
        [item.id]: {
          id: item.id,
          boothId,
          name: item.name,
          price: Number(item.price),
          image: item.image || item.imageUrl || '',
          qty: currentQty + 1,
        },
      };
    });
    setActiveBoothId(boothId);
    if (boothName) setActiveBoothName(boothName);
  };

  const decrementItem = (itemId) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      if (existing.qty <= 1) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return {
        ...prev,
        [itemId]: { ...existing, qty: existing.qty - 1 },
      };
    });
  };

  const clearCart = () => {
    setCart({});
    setActiveBoothId(null);
    setActiveBoothName('');
  };

  const cartItems = useMemo(
    () => Object.values(cart).filter((item) => item.qty > 0),
    [cart]
  );

  const totalItems = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cartItems]
  );

  const platformFee = totalItems > 0 ? 12 : 0;
  const gst = totalItems > 0 ? Math.round((subtotal + platformFee) * 0.05) : 0;
  const totalPayable = subtotal + platformFee + gst;

  const checkout = async (boothId) => {
    const targetBoothId = boothId || activeBoothId;
    const boothScopedItems = cartItems.filter((item) => item.boothId === targetBoothId);
    if (!targetBoothId || boothScopedItems.length === 0) {
      throw new Error('Your booth cart is empty.');
    }

    return api.orders.checkout({
      boothId: targetBoothId,
      mode: orderMode,
      items: boothScopedItems.map((item) => ({
        productId: item.id,
        itemId: item.id,
        quantity: item.qty,
      })),
    });
  };

  const verifyPaymentAndClear = async (payload) => {
    const res = await api.orders.verifyPayment(payload);
    clearCart();
    setIsDrawerOpen(false);
    return res?.order || res;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        cartItems,
        activeBoothId,
        activeBoothName,
        setActiveBoothId,
        orderMode,
        setOrderMode,
        totalItems,
        subtotal,
        platformFee,
        gst,
        totalPayable,
        addItem,
        decrementItem,
        clearCart,
        checkout,
        verifyPaymentAndClear,
        isDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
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
