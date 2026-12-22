import axios from "axios";
import { MENU_IMAGES } from "./products";

// npm/server/index.js энэ хаяг дээр ажиллана.
export const API_URL = "http://localhost:8081";

const api = axios.create({ baseURL: API_URL, timeout: 8000, withCredentials: true });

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
