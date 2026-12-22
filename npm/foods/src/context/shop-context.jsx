import React, { createContext, useMemo, useState } from "react";
import { PRODUCTS } from "../products";

export const ShopContext = createContext(null);

export const MAX_COUNT = 99;

const getDefaultCart = () => Object.fromEntries(PRODUCTS.map((product) => [product.id, 0]));

const clampCount = (value) => {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) ? Math.min(Math.max(count, 0), MAX_COUNT) : 0;
};

export const ShopContextProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(getDefaultCart);

  const contextValue = useMemo(() => {
    const change = (itemId, next) =>
      setCartItems((prev) => ({ ...prev, [itemId]: clampCount(next(prev[itemId] || 0)) }));

    return {
      cartItems,
      addToCart: (itemId) => change(itemId, (count) => count + 1),
      removeFromCart: (itemId) => change(itemId, (count) => count - 1),
      updateCartItemCount: (newAmount, itemId) => change(itemId, () => newAmount),
      getTotalCartAmount: () =>
        PRODUCTS.reduce((sum, product) => sum + (cartItems[product.id] || 0) * product.price, 0),
      getTotalCartCount: () => Object.values(cartItems).reduce((sum, count) => sum + count, 0),
      checkout: () => setCartItems(getDefaultCart()),
    };
  }, [cartItems]);

  return <ShopContext.Provider value={contextValue}>{children}</ShopContext.Provider>;
};
