import axios from "axios";
import { MENU_IMAGES } from "./products";

// npm/server/index.js сайттай нэг компьютер дээр ажиллана. Утаснаас 192.168.x.x хаягаар орсон ч серверээ олно.
// Vercel дээр сервер сайттайгаа нэг хаягтай (/api).
export const ONLINE_URL = "/api";
export const serverUrl = (hostname) => (/^(localhost|\d+(\.\d+){3})$/.test(hostname) ? `http://${hostname}:8081` : ONLINE_URL);
export const API_URL = serverUrl(window.location.hostname);

// Онлайн сервер удаан дуудагдаагүй бол асахдаа хэдэн секунд болдог
const api = axios.create({ baseURL: API_URL, timeout: API_URL === ONLINE_URL ? 25000 : 8000, withCredentials: true });

// Нэвтрэлтийн хугацаа дуусвал (401) auth-context мэдэж, нэвтрэх хуудас руу илгээнэ.
let signedOut = () => {};
export const onSignedOut = (listener) => { signedOut = listener; };
api.interceptors.response.use(undefined, (err) => {
  if (err.response?.status === 401 && err.config?.url !== "/login") signedOut();
  return Promise.reject(err);
});

export const FOOD_TYPES = ["1-р хоол", "2-р хоол", "Уух зүйлс"];

export async function getFoods() {
  const { data } = await api.get("/");
  if (!Array.isArray(data)) throw new Error("Серверээс хоолны жагсаалт ирсэнгүй");
  return data;
}

export async function getFood(id) {
  const { data } = await api.get(`/read/${id}`);
  return data[0] ?? null;
}

// values: { name, price, description, type, image }
export const createFood = (values) => api.post("/food", values);
export const updateFood = (id, values) => api.put(`/update/${id}`, values);
export const deleteFood = (id) => api.delete(`/delete/${id}`);
// order: { key, name, phone, note, table, payment, items: [{ id, count }], total }. Хариу: { id, total }
export const createOrder = async (order) => (await api.post("/orders", order)).data;
export const trackOrder = async (key) => (await api.get(`/orders/track/${key}`)).data; // { id, createdAt, total, tableName, payment, status, accepted, paid, items }
export const getQpayMode = async () => (await api.get("/qpay")).data.mode; // "off" | "test" | "live"
export const getQpayInvoice = async (key) => (await api.post(`/orders/track/${key}/qpay`)).data; // { paid: true } эсвэл { paid: false, qrImage, banks: [{ name, logo, link }], test }
export const checkQpayPaid = async (key) => (await api.post(`/orders/track/${key}/paid`)).data.paid;
export const getOrders = async () => (await api.get("/orders")).data;
// change: { status, accepted, paid }, зөвхөн өөрчлөхөө өгнө
export const updateOrder = (id, change) => api.put(`/orders/${id}`, change);
export const sendFeedback = (values) => api.post("/feedback", values); // { name, email, subject, message }
export const getFeedback = async () => (await api.get("/feedback")).data;
export const setFeedbackSeen = (id, seen) => api.put(`/feedback/${id}`, { seen });
export const getStats = async () => (await api.get("/stats", { params: { offset: new Date().getTimezoneOffset() } })).data;
export const setFoodAvailable = (id, available) => api.put(`/available/${id}`, { available });
export const getWaiting = async () => (await api.get("/orders/waiting")).data; // { count, latest, feedback }
export const setupAdmin = (values) => api.post("/setup", values); // { code, name, email, password }
export const signup = (values) => api.post("/signup", values);
export const login = async (values) => (await api.post("/login", values)).data;
export const logout = () => api.post("/logout");
// { off: true } (мэдээллийн сан холбогдоогүй), { valid: false } эсвэл { valid: true, name, email, role: "admin" | "visitor" }
export async function getSession() {
  try {
    const { data } = await api.get("/session");
    // Функц байхгүй хост хаяг бүрд сайтын HTML буцаадаг
    return typeof data?.valid === "boolean" ? data : { off: true };
  } catch (err) {
    if (err.response?.data?.code === "no-database") return { off: true };
    throw err;
  }
}

// Зургийн хаягийг харуулах боломжтой URL болгоно. Боломжгүй бол null.
export function foodImageUrl(image) {
  if (!image || typeof image !== "string") return null;
  if (MENU_IMAGES[image]) return MENU_IMAGES[image];
  if (image.startsWith("/uploads/")) return API_URL + image;
  if (/^(https?:|data:image\/|blob:)/.test(image)) return image;
  // Статик зураг (webpack-ийн гаргасан зам). Хуучин "C:\fakepath\..." утга зураг биш.
  if (/^\/?(static|assets)\//.test(image)) return image;
  return null;
}
