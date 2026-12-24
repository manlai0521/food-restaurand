import axios from "axios";
import { MENU_IMAGES } from "./products";

// npm/server/index.js сайттай нэг компьютер дээр ажиллана. Утаснаас 192.168.x.x хаягаар орсон ч серверээ олно.
// Vercel зэрэг онлайн хаяг дээр сервер хараахан байхгүй: null.
export const serverUrl = (hostname) => (/^(localhost|\d+(\.\d+){3})$/.test(hostname) ? `http://${hostname}:8081` : null);
export const API_URL = serverUrl(window.location.hostname);

const api = axios.create({ baseURL: API_URL, timeout: 8000, withCredentials: true });
// Сервергүй үед хүсэлт сайтын өөрийнх нь хаяг руу очвол HTML хуудас амжилттай хариу мэт буцна. Тиймээс огт илгээхгүй.
if (!API_URL) {
  api.interceptors.request.use(() => Promise.reject({ response: { status: 503, data: { message: "Сервер холбогдоогүй байна." } } }));
}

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
export const getOrders = async () => (await api.get("/orders")).data;
// change: { status, accepted, paid }, зөвхөн өөрчлөхөө өгнө
export const updateOrder = (id, change) => api.put(`/orders/${id}`, change);
export const sendFeedback = (values) => api.post("/feedback", values); // { name, email, subject, message }
export const getFeedback = async () => (await api.get("/feedback")).data;
export const setFeedbackSeen = (id, seen) => api.put(`/feedback/${id}`, { seen });
export const getStats = async () => (await api.get("/stats")).data;
export const setFoodAvailable = (id, available) => api.put(`/available/${id}`, { available });
export const getWaiting = async () => (await api.get("/orders/waiting")).data; // { count, latest, feedback }
export const signup = (values) => api.post("/signup", values);
export const login = async (values) => (await api.post("/login", values)).data;
export const logout = () => api.post("/logout");
// { valid: false } эсвэл { valid: true, name, email, role: "admin" | "visitor" }
export const getSession = async () => (await api.get("/session")).data;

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
