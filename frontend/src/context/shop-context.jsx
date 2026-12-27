import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createOrder, foodImageUrl, getFoods } from "../api";
import { PRODUCTS } from "../products";
import { loadContact, loadOrders, loadPending, rememberOrder, saveContact, savePending } from "./saved-orders";
import { CART_KEY, clampCount, loadCart, parseCart, saveCart } from "./saved-cart";

// Таах боломжгүй түлхүүр: захиалгын төлөвийг үүгээр хардаг.
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

export const ShopContext = createContext(null);

export const ShopContextProvider = ({ children }) => {
  // Сервер хариулах хүртэл, эсвэл унтраатай үед жишээ цэсийг харуулна.
  const [menu, setMenu] = useState(PRODUCTS);
  const [menuLoading, setMenuLoading] = useState(true); // зөвхөн анхны ачаалал
  const [menuFailed, setMenuFailed] = useState(false); // нэг ч удаа ачаалагдаагүй: menu нь жишээ цэс, үнэ нь бодит биш
  const [cartItems, setCartItems] = useState(loadCart); // { хоолны id: тоо }
  const [someRemoved, setSomeRemoved] = useState(false);
  const [contact, setContact] = useState(loadContact); // { name, phone, note, table }
  const [myOrders, setMyOrders] = useState(loadOrders);
  const lastOrder = useRef(null); // тасарсан хүсэлтийг давтахад хоёр захиалга үүсгэхгүй
  lastOrder.current ??= loadPending();
  const menuReceived = useRef(false);
  const latestCart = useRef(cartItems);
  latestCart.current = cartItems;

  const loadMenu = useCallback(async () => {
    try {
      const foods = await getFoods();
      // Цэснээс устсан, эсвэл дууссан хоолыг сагснаас хасна. Сервер хариулаагүй үед юу ч хасахгүй.
      const ids = new Set(foods.filter((food) => food.available !== 0).map((food) => String(food.id)));
      const gone = Object.keys(latestCart.current).filter((id) => latestCart.current[id] > 0 && !ids.has(id));
      if (gone.length > 0) {
        setSomeRemoved(true);
        setCartItems((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => ids.has(id))));
      }
      menuReceived.current = true;
      setMenuFailed(false);
      setMenu(foods.map((food) => ({
        ...food,
        price: Number(food.price),
        soldOut: food.available === 0,
        productImage: foodImageUrl(food.productImage),
      })));
    } catch (err) {
      if (err.response?.data?.code === "no-database") return; // үзүүлэх хувилбар: жишээ цэс хэвээр
      console.error(err);
      if (!menuReceived.current) setMenuFailed(true);
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => { loadMenu(); }, [loadMenu]);
  useEffect(() => { saveCart(cartItems); }, [cartItems]);

  // Өөр цонхонд өөрчилсөн сагсыг дагана.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === CART_KEY || event.key === null) setCartItems(parseCart(event.newValue));
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const contextValue = useMemo(() => {
    const change = (itemId, next) =>
      setCartItems((prev) => ({ ...prev, [itemId]: clampCount(next(prev[itemId] || 0)) }));
    // Цэснээс хасагдсан хоол сагсанд тооцогдохгүй.
    const cartProducts = menu.filter((product) => cartItems[product.id] > 0);

    const getTotalCartAmount = () =>
      cartProducts.reduce((sum, product) => sum + cartItems[product.id] * product.price, 0);

    const placeOrder = async (payment, details = contact) => {
      const content = {
        ...details,
        payment,
        items: cartProducts.map(({ id }) => ({ id, count: cartItems[id] })),
        total: getTotalCartAmount(),
      };
      const text = JSON.stringify(content);
      if (lastOrder.current.text !== text) {
        lastOrder.current = { text, key: newKey() };
        savePending(lastOrder.current);
      }
      try {
        const order = await createOrder({ ...content, key: lastOrder.current.key });
        setMyOrders(rememberOrder({ id: order.id, key: lastOrder.current.key }));
        lastOrder.current = {};
        savePending({});
        setCartItems({});
        return order;
      } catch (err) {
        if (err.response?.status === 409) await loadMenu(); // үнэ, цэс өөрчлөгдсөн
        throw err;
      }
    };

    return {
      contact,
      setContact: (value) => { setContact(value); saveContact(value); },
      myOrders,
      placeOrder,
      menu,
      loadMenu,
      menuLoading,
      menuFailed,
      someRemoved,
      dismissRemoved: () => setSomeRemoved(false),
      cartItems,
      cartProducts,
      addToCart: (itemId) => change(itemId, (count) => count + 1),
      removeFromCart: (itemId) => change(itemId, (count) => count - 1),
      updateCartItemCount: (newAmount, itemId) => change(itemId, () => newAmount),
      getTotalCartAmount,
      getTotalCartCount: () => cartProducts.reduce((sum, product) => sum + cartItems[product.id], 0),
    };
  }, [menu, loadMenu, menuLoading, menuFailed, someRemoved, cartItems, contact, myOrders]);

  return <ShopContext.Provider value={contextValue}>{children}</ShopContext.Provider>;
};
