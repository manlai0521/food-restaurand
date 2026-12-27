// Сагсыг хөтчид хадгална. Зөвхөн хоолны id, тоо хадгалах тул нэр, үнэ үргэлж одоогийн цэснээс гарна.
export const CART_KEY = "food-cart";
export const MAX_COUNT = 99;

export const clampCount = (value) => {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) ? Math.min(Math.max(count, 0), MAX_COUNT) : 0;
};

// Хадгалсан текстийг { id: тоо } болгоно. Уншигдахгүй эсвэл буруу хэсгийг алгасна.
export function parseCart(text) {
  try {
    const saved = JSON.parse(text);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved)
        .map(([id, count]) => [id, clampCount(count)])
        .filter(([id, count]) => /^\d+$/.test(id) && count > 0)
    );
  } catch {
    return {};
  }
}

// Хувийн горим зэрэгт хадгалалт хаалттай байж болно. Тэр үед сагс хуудас хаагдтал ажиллана.
export function loadCart() {
  try {
    return parseCart(window.localStorage.getItem(CART_KEY));
  } catch {
    return {};
  }
}

export function saveCart(cartItems) {
  try {
    const kept = Object.fromEntries(Object.entries(cartItems).filter(([, count]) => count > 0));
    window.localStorage.setItem(CART_KEY, JSON.stringify(kept));
  } catch (err) {
    console.error(err);
  }
}
