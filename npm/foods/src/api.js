import axios from "axios";

// npm/server/index.js энэ хаяг дээр ажиллана.
export const API_URL = "http://localhost:8081";

const api = axios.create({ baseURL: API_URL, timeout: 8000, withCredentials: true });

export const FOOD_TYPES = ["1-р хоол", "2-р хоол", "Уух зүйлс"];

export async function getFoods() {
  const { data } = await api.get("/");
  if (!Array.isArray(data)) throw new Error("Серверээс хоолны жагсаалт ирсэнгүй");
  return data.map(normalizeFood);
}

export async function getFood(id) {
  const { data } = await api.get(`/read/${id}`);
  return Array.isArray(data) && data[0] ? normalizeFood(data[0]) : null;
}

// values: { name, price, description, type, image }
export const createFood = (values) => api.post("/food", values);
export const updateFood = (id, values) => api.put(`/update/${id}`, values);
export const deleteFood = (id) => api.delete(`/delete/${id}`);
export const signup = (values) => api.post("/signup", values);
export const logout = () => api.get("/logout");
export const getSession = async () => (await api.get("/")).data;

// MySQL баганын нэрийн том, жижиг үсэг хүснэгтээс хамаарч өөр ирж болно.
function normalizeFood(row) {
  const lower = {};
  Object.keys(row).forEach((key) => { lower[key.toLowerCase()] = row[key]; });
  return {
    id: lower.id,
    productName: lower.productname ?? "",
    price: lower.price ?? "",
    description: lower.description ?? "",
    productType: lower.producttype ?? "",
    productImage: lower.productimage ?? "",
  };
}

// Зургийн хаягийг харуулах боломжтой URL болгоно. Боломжгүй бол null.
export function foodImageUrl(image) {
  if (!image || typeof image !== "string") return null;
  if (image.startsWith("/uploads/")) return API_URL + image;
  if (/^(https?:|data:image\/|blob:)/.test(image)) return image;
  // Статик зураг (webpack-ийн гаргасан зам). Хуучин "C:\fakepath\..." утга зураг биш.
  if (/^\/?(static|assets)\//.test(image)) return image;
  return null;
}
