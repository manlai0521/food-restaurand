import React, { createContext, useCallback, useMemo, useState } from "react";
import { foodImageUrl, getFoods } from "../api";
import { PRODUCTS } from "../products";

export const ShopContext = createContext(null);

export const MAX_COUNT = 99;

const clampCount = (value) => {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) ? Math.min(Math.max(count, 0), MAX_COUNT) : 0;
};

export const ShopContextProvider = ({ children }) => {
  // Сервер хариулах хүртэл, эсвэл унтраатай үед жишээ цэсийг харуулна.
  const [menu, setMenu] = useState(PRODUCTS);
  const [cartItems, setCartItems] = useState({}); // { хоолны id: тоо }

  const loadMenu = useCallback(async () => {
    try {
      const foods = await getFoods();
      setMenu(foods.map((food) => ({
        ...food,
        price: Number(food.price),
        productImage: foodImageUrl(food.productImage),
      })));
    } catch (err) {
      console.error(err);
    }
  }, []);

  const contextValue = useMemo(() => {
    const change = (itemId, next) =>
      setCartItems((prev) => ({ ...prev, [itemId]: clampCount(next(prev[itemId] || 0)) }));
    // Цэснээс хасагдсан хоол сагсанд тооцогдохгүй.
    const cartProducts = menu.filter((product) => cartItems[product.id] > 0);

    return {
      menu,
      loadMenu,
      cartItems,
      cartProducts,
      addToCart: (itemId) => change(itemId, (count) => count + 1),
      removeFromCart: (itemId) => change(itemId, (count) => count - 1),
      updateCartItemCount: (newAmount, itemId) => change(itemId, () => newAmount),
      getTotalCartAmount: () =>
        cartProducts.reduce((sum, product) => sum + cartItems[product.id] * product.price, 0),
      getTotalCartCount: () => cartProducts.reduce((sum, product) => sum + cartItems[product.id], 0),
      checkout: () => setCartItems({}),
    };
  }, [menu, loadMenu, cartItems]);

  return <ShopContext.Provider value={contextValue}>{children}</ShopContext.Provider>;
};
