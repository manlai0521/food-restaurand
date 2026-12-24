// Энэ хөтчөөс илгээсэн сүүлийн захиалгууд: [{ id, key }], шинэ нь эхэндээ. Түлхүүрээр нь төлөвийг харна.
export const ORDERS_KEY = "food-orders";
const MAX_ORDERS = 10;

export function loadOrders() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ORDERS_KEY));
    return Array.isArray(saved) ? saved.filter((order) => Number.isInteger(order?.id) && typeof order.key === "string") : [];
  } catch {
    return [];
  }
}

export function rememberOrder(order) {
  const orders = [order, ...loadOrders().filter(({ key }) => key !== order.key)].slice(0, MAX_ORDERS);
  try {
    window.localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch (err) {
    console.error(err);
  }
  return orders;
}

// Хариу нь ирээгүй захиалга { text, key }. Хуудас дахин ачаалагдсан ч ижил түлхүүрээр илгээж, хоёр захиалга үүсгэхгүй.
const PENDING_KEY = "food-pending";

export function loadPending() {
  try {
    const { text, key } = JSON.parse(window.sessionStorage.getItem(PENDING_KEY)) || {};
    return typeof text === "string" && typeof key === "string" ? { text, key } : {};
  } catch {
    return {};
  }
}

export function savePending(pending) {
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch (err) {
    console.error(err);
  }
}

// Нэр, утас: QR уншуулах гэж банкны апп руу шилжихэд хөтөч хуудсыг дахин ачаалж болдог тул таб хаагдтал хадгална.
const CONTACT_KEY = "food-contact";

export function loadContact() {
  try {
    const { name, phone, note, table = "" } = JSON.parse(window.sessionStorage.getItem(CONTACT_KEY)) || {};
    return [name, phone, note, table].every((value) => typeof value === "string") ? { name, phone, note, table } : null;
  } catch {
    return null;
  }
}

export function saveContact(contact) {
  try {
    window.sessionStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
  } catch (err) {
    console.error(err);
  }
}
