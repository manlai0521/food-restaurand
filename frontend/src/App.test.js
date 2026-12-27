import { webcrypto } from "crypto";
import fs from "fs";
import path from "path";
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import App from "./App";
import emailjs from "@emailjs/browser";
import * as api from "./api";
import { CART_KEY, parseCart } from "./context/saved-cart";
import { PRODUCTS } from "./products";
import shrinkImage from "./shrink-image";

jest.mock("./api", () => ({
  ...jest.requireActual("./api"),
  getFoods: jest.fn(), getFood: jest.fn(), createFood: jest.fn(), updateFood: jest.fn(),
  deleteFood: jest.fn(), signup: jest.fn(), setupAdmin: jest.fn(), login: jest.fn(), logout: jest.fn(), getSession: jest.fn(),
  createOrder: jest.fn(), getOrders: jest.fn(), updateOrder: jest.fn(), sendFeedback: jest.fn(), getFeedback: jest.fn(), setFeedbackSeen: jest.fn(), getStats: jest.fn(),
  getWaiting: jest.fn(), trackOrder: jest.fn(), getQpayMode: jest.fn(), getQpayInvoice: jest.fn(), checkQpayPaid: jest.fn(), setFoodAvailable: jest.fn(), onSignedOut: jest.fn(),
}));

const FOOD = { id: 7, productName: "Хуушуур", price: 12, description: "Үхрийн мах", productType: "2-р хоол", productImage: "" };

const ADMIN = { valid: true, name: "Эзэн", email: "owner@example.com", role: "admin" };
const VISITOR = { ...ADMIN, email: "guest@example.com", role: "visitor" };
const GUEST = { valid: false };
const ORDER_AT = new Date(2026, 11, 23, 9, 5).getTime();
const ORDER = {
  id: 4, createdAt: ORDER_AT, customerName: "Бат", phone: "9911 2233", note: "Сонгиногүй", tableName: "2",
  payment: "qpay", total: 12034, status: "new", accepted: 0, paid: 0, items: [{ name: "Хуушуур", price: 12, count: 2 }, { name: "Бууз", price: 12010, count: 1 }],
};
const MESSAGE = { id: 2, createdAt: ORDER_AT, name: "Сараа", email: "s@example.com", subject: "Талархал", message: "Амттай байлаа", seen: 0 };
const DAYS = [17, 18, 19, 20, 21, 22, 23].map((date) => ({ start: new Date(2026, 11, date).getTime(), orders: 0, revenue: 0 }));
const NO_STATS = { all: { orders: 0, revenue: 0 }, today: DAYS[6], days: DAYS, top: [] };

const open = (path) => {
  window.history.pushState({}, "", path);
  return render(<App />);
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fillContact = () => { type("Нэр", "Бат"); type("Утасны дугаар", "9911 2233"); };
const click = (role, name) => fireEvent.click(screen.getByRole(role, { name }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  global.crypto = webcrypto;
  jest.spyOn(console, "error").mockImplementation(() => {});
  api.getFoods.mockResolvedValue([...PRODUCTS, FOOD].map((food, i) => (food === FOOD ? FOOD : { ...food, id: i + 100 })));
  api.getFood.mockResolvedValue(FOOD);
  api.getSession.mockResolvedValue(ADMIN);
  api.logout.mockResolvedValue(GUEST);
  api.createOrder.mockResolvedValue({ id: 31, total: 70 });
  api.getQpayMode.mockResolvedValue("off");
  api.getOrders.mockResolvedValue([ORDER]);
  api.getStats.mockResolvedValue(NO_STATS);
  api.getFeedback.mockResolvedValue([MESSAGE]);
  api.getWaiting.mockResolvedValue({ count: 1, latest: 4, feedback: 0 });
  [api.setFoodAvailable, api.createFood, api.updateFood, api.deleteFood, api.updateOrder, api.sendFeedback, api.setFeedbackSeen].forEach((fn) => fn.mockResolvedValue({}));
});
afterEach(() => { cleanup(); jest.restoreAllMocks(); jest.clearAllMocks(); });

test.each([
  ["/", "Халуун хоолоо сонгоод захиалаарай"], ["/products", "Халуун хоолоо сонгоод захиалаарай"],
  ["/product12", "Хоолны жагсаалт"], ["/cart", "Таны захиалга"], ["/cart1", "Захиалгууд"], ["/orders", "Захиалгууд"], ["/messages", "Санал хүсэлт"], ["/bruh", "Хуудас олдсонгүй"], ["/food/7", "Хуушуур"], ["/food/999", "Ийм хоол алга"], ["/my-orders", "Миний захиалга"],
  ["/option", "Захиалга баталгаажуулах"], ["/card", "Кредит карт"], ["/qpay", "Захиалга баталгаажуулах"],
  ["/feedback", "Санал хүсэлт"], ["/login", "Админ тойм"], ["/home", "Админ тойм"], ["/signup", "Шинэ хаяг үүсгэх"],
  ["/admin", "Админ тойм"], ["/visitor", "Тавтай морил"], ["/choose", "Хэрэглэгчийн төрөл"],
  ["/adminb", "Админ тойм"], ["/new", "Админ тойм"], ["/form", "Хоолны жагсаалт"], ["/create", "Хоол нэмэх"],
  ["/read/7", "Хуушуур"], ["/edit/7", "Хоол засах"], ["/piechart", "Анализ"],
])("%s хуудас нээгдэнэ", async (path, heading) => {
  open(path);
  expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  // React-ийн key, prop, act зэрэг анхааруулга гарах ёсгүй.
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  expect(console.error.mock.calls.map((call) => String(call[0])).filter((text) => text.startsWith("Warning"))).toEqual([]);
});

test("төрлөөр шүүж, сагсанд нэмж, картаар баталгаажуулна", async () => {
  open("/");
  await screen.findByRole("heading", { level: 3, name: "Хуушуур" });
  click("button", "Уух зүйлс");
  expect(screen.queryByRole("heading", { level: 3, name: "Цуйван" })).not.toBeInTheDocument();
  click("button", "Сагсанд нэмэх, Americano");
  expect(screen.getByRole("button", { name: "Americano: нэгийг нэмэх" })).toHaveFocus();
  click("button", "Americano: нэгийг нэмэх");
  click("link", "Сагс, 2 хоол");
  expect(screen.getByText("Нийт төлбөр: 28,000₮")).toBeInTheDocument();

  const count = screen.getByLabelText("Americano: тоо ширхэг");
  fireEvent.change(count, { target: { value: "" } });
  expect(screen.getByText("Americano")).toBeInTheDocument();
  fireEvent.change(count, { target: { value: "5" } });
  fireEvent.blur(count);
  expect(screen.getByText("Нийт төлбөр: 70,000₮")).toBeInTheDocument();

  click("link", "Захиалга баталгаажуулах");
  fireEvent.click(await screen.findByRole("button", { name: "Захиалга илгээх" }));
  expect(screen.getByText("Утасны дугаараа 8 оронтой оруулна уу.")).toBeInTheDocument();
  fillContact();
  click("radio", /Карт/);
  click("button", "Үргэлжлүүлэх");
  click("button", "Зөвшөөрөх");
  expect(screen.getByText("Картын дугаар буруу байна")).toBeInTheDocument();
  type(/Картын дугаар/, "4242424242424242");
  type(/Картын нэр/, "TEST");
  type(/Дуусах хугацаа/, "1299");
  type(/CVC/, "123");
  click("button", "Зөвшөөрөх");
  expect(await screen.findByRole("heading", { name: "Захиалга илгээгдлээ" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Захиалгын дугаар: 31" })).toBeInTheDocument();
  const { id } = (await api.getFoods.mock.results[0].value).find((food) => food.productName === "Americano");
  expect(api.createOrder).toHaveBeenCalledWith({
    key: expect.stringMatching(/^\w{32}$/), name: "Бат", phone: "9911 2233", note: "", table: "", payment: "card",
    items: [{ id, count: 5 }], total: 70000,
  });
  expect(screen.getByRole("link", { name: "Сагс, 0 хоол" })).toBeInTheDocument();
});

test("сагсны тоо 0-ээс доош орохгүй", async () => {
  api.getFoods.mockResolvedValue(PRODUCTS);
  open("/");
  click("button", `Сагсанд нэмэх, ${PRODUCTS[0].productName}`);
  click("link", "Сагс, 1 хоол");
  await screen.findByText("Нийт төлбөр: 10,000₮");
  click("button", `${PRODUCTS[0].productName}: нэгийг хасах`);
  expect(screen.getByText("Захиалга хоосон байна")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Сагс, 0 хоол" })).toBeInTheDocument();
});

test("сервер унтраатай үед жишээ цэс харуулж, засах товчийг хаана", async () => {
  api.getFoods.mockRejectedValue(new Error("offline"));
  open("/form");
  expect(await screen.findByText(/Сервертэй холбогдсонгүй/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Устгах: Цуйван" })).toBeDisabled();
});

test("хоолыг баталгаажуулсны дараа л устгана", async () => {
  open("/form");
  fireEvent.click(await screen.findByRole("button", { name: "Устгах: Хуушуур" }));
  expect(api.deleteFood).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Устгах" }));
  await waitFor(() => expect(api.deleteFood).toHaveBeenCalledWith(7));
});

test("засах маягт хуучин утгаар дүүрч, зөв талбараар хадгална", async () => {
  open("/edit/7");
  expect(await screen.findByLabelText(/Хоолны нэр/)).toHaveValue("Хуушуур");
  type(/Үнэ/, "15");
  click("button", "Хадгалах");
  await waitFor(() => expect(api.updateFood).toHaveBeenCalledWith("7", {
    name: "Хуушуур", price: 15, description: "Үхрийн мах", type: "2-р хоол", image: "",
  }));
});

test("бүртгүүлэх маягт утгыг илгээж, серверийн алдааг харуулна", async () => {
  api.getSession.mockResolvedValue(GUEST);
  api.signup.mockRejectedValue({ response: { status: 409, data: { message: "Энэ имэйл бүртгэлтэй байна" } } });
  open("/signup");
  type("Нэр", "Бат");
  type("Имэйл", "bat@example.com");
  type("Нууц үг", "Abcdefg1");
  click("button", "Хаяг үүсгэх");
  expect(await screen.findByText("Энэ имэйл бүртгэлтэй байна")).toBeInTheDocument();
  expect(api.signup).toHaveBeenCalledWith({ name: "Бат", email: "bat@example.com", password: "Abcdefg1" });
});

test("Expo-гийн вэб загвар дотор толгой хэсэг, хуудас хоёр дээр доороо байрлана", () => {
  const html = fs.readFileSync(path.join(__dirname, "../node_modules/@expo/webpack-config/web-default/index.html"), "utf8");
  const style = document.createElement("style");
  style.textContent = /<style>([\s\S]*?)<\/style>/.exec(html)[1];
  document.head.prepend(style); // хуудсанд хамгийн түрүүнд ордог
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  expect(getComputedStyle(root).display).toBe("flex");

  window.history.pushState({}, "", "/");
  render(<App />, { container: root });
  expect(getComputedStyle(root).display).toBe("block");
  expect(getComputedStyle(document.body).display).toBe("block");
  cleanup();
  root.remove();
  style.remove();
});

const ADMIN_PATHS = ["/admin", "/adminb", "/new", "/form", "/product12", "/create", "/read/7", "/edit/7", "/piechart", "/cart1", "/orders", "/messages"];

test.each([...ADMIN_PATHS, "/home"])("нэвтрээгүй хүнийг %s хуудаснаас нэвтрэх рүү илгээнэ", async (path) => {
  api.getSession.mockResolvedValue(GUEST);
  open(path);
  expect(await screen.findByRole("heading", { level: 1, name: "Нэвтрэх" })).toBeInTheDocument();
});

test.each(ADMIN_PATHS)("энгийн хэрэглэгчид %s хуудсыг харуулахгүй", async (path) => {
  api.getSession.mockResolvedValue(VISITOR);
  open(path);
  expect(await screen.findByRole("heading", { level: 1, name: "Зөвхөн админд нээлттэй" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Админ" })).not.toBeInTheDocument();
});

test("нэвтэрсний дараа очих гэж байсан хуудас руу орж, гарахад хаагдана", async () => {
  api.getSession.mockResolvedValue(GUEST);
  open("/form");
  await screen.findByRole("heading", { level: 1, name: "Нэвтрэх" });
  type("Имэйл", "owner@example.com");
  type("Нууц үг", "x");
  api.login.mockRejectedValueOnce({ response: { status: 401, data: { message: "Имэйл эсвэл нууц үг буруу байна" } } });
  const submit = () => fireEvent.click(screen.getAllByRole("button", { name: "Нэвтрэх" }).pop());
  submit();
  expect(await screen.findByText("Имэйл эсвэл нууц үг буруу байна")).toBeInTheDocument();
  api.login.mockResolvedValueOnce(ADMIN);
  submit();
  expect(await screen.findByRole("heading", { level: 1, name: "Хоолны жагсаалт" })).toBeInTheDocument();
  click("button", "Гарах");
  expect(await screen.findByRole("heading", { level: 1, name: "Нэвтрэх" })).toBeInTheDocument();
});

test("онцлох хоолны орцыг салгаж, буцааж нийлүүлнэ", async () => {
  api.getFoods.mockResolvedValue([{ ...FOOD, description: "сонгино, Үхрийн мах, , чихэр" }]);
  open("/");
  const list = await screen.findByLabelText("Хуушуур: орц");
  expect(list).not.toBeVisible();
  click("button", "Орцыг салгах");
  expect(list).toBeVisible();
  expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Сонгино", "Үхрийн мах", "Чихэр"]);
  click("button", "Орцыг нийлүүлэх");
  expect(list).not.toBeVisible();
});

test("орцгүй хоолонд салгах товч гарахгүй", async () => {
  api.getFoods.mockResolvedValue([{ ...FOOD, description: "" }]);
  open("/");
  await screen.findByRole("heading", { level: 2, name: "Хуушуур" });
  expect(screen.queryByRole("button", { name: "Орцыг салгах" })).not.toBeInTheDocument();
});

const savedCart = () => JSON.parse(localStorage.getItem(CART_KEY));
const reload = (path) => { cleanup(); return open(path); };

test("сагс хуудас дахин ачаалсны дараа хэвээр, баталгаажуулахад хоосорно", async () => {
  open("/");
  fireEvent.click(await screen.findByRole("button", { name: "Сагсанд нэмэх, Хуушуур" }));
  click("button", "Хуушуур: нэгийг нэмэх");
  expect(savedCart()).toEqual({ 7: 2 }); // үнэ, нэр хадгалагдахгүй

  reload("/cart"); // серверээс нэмсэн хоол жишээ цэсэнд байхгүй ч сагсанд үлдэнэ
  expect(await screen.findByText("Нийт төлбөр: 24₮")).toBeInTheDocument();

  reload("/card"); // нэр, утасгүйгээр төлбөрийн хуудас руу шууд орохгүй
  await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" });
  fillContact();
  click("button", "Захиалга илгээх");
  await screen.findByRole("heading", { name: "Захиалга илгээгдлээ" });
  await waitFor(() => expect(savedCart()).toEqual({}));
  reload("/cart");
  expect(await screen.findByText("Захиалга хоосон байна")).toBeInTheDocument();
});

test("хадгалсан хоолны үнэ өөрчлөгдвөл шинэ үнээр, устсан бол мэдэгдээд хасна", async () => {
  localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2, 55: 3 }));
  api.getFoods.mockResolvedValue([{ ...FOOD, price: 20 }]);
  open("/cart");
  expect(await screen.findByText("Нийт төлбөр: 40₮")).toBeInTheDocument();
  expect(screen.getByText("Цэснээс хасагдсан эсвэл дууссан хоолыг таны сагснаас авлаа.")).toBeInTheDocument();
  await waitFor(() => expect(savedCart()).toEqual({ 7: 2 }));
  click("button", "Хаах");
  expect(screen.queryByText("Цэснээс хасагдсан эсвэл дууссан хоолыг таны сагснаас авлаа.")).not.toBeInTheDocument();
});

test("сервер унтраатай үед хадгалсан сагснаас юу ч хасахгүй", async () => {
  localStorage.setItem(CART_KEY, JSON.stringify({ 1: 1, 55: 3 }));
  api.getFoods.mockRejectedValue(new Error("offline"));
  open("/cart");
  expect(await screen.findByText("Нийт төлбөр: 10,000₮")).toBeInTheDocument();
  expect(savedCart()).toEqual({ 1: 1, 55: 3 });
});

test("уншигдахгүй, буруу хадгалсан сагс сайтыг унагахгүй", async () => {
  for (const text of ["{", "null", "[1,2]", "5", null]) expect(parseCart(text)).toEqual({});
  expect(parseCart('{"1":2,"2":-4,"3":"x","4":1000,"5":1.9,"__proto__":3,"a":1}')).toEqual({ 1: 2, 4: 99, 5: 1 });
  localStorage.setItem(CART_KEY, "{эвдэрсэн");
  open("/cart");
  expect(await screen.findByText("Захиалга хоосон байна")).toBeInTheDocument();
});

test("хөтөч хадгалахыг хориглосон ч сагс ажиллана", async () => {
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  open("/");
  fireEvent.click(await screen.findByRole("button", { name: "Сагсанд нэмэх, Хуушуур" }));
  expect(screen.getByRole("link", { name: "Сагс, 1 хоол" })).toBeInTheDocument();
});

test("өөр цонхонд өөрчилсөн сагс энд шинэчлэгдэнэ", async () => {
  open("/cart");
  await screen.findByText("Захиалга хоосон байна");
  fireEvent(window, new StorageEvent("storage", { key: CART_KEY, newValue: '{"7":3}' }));
  expect(await screen.findByText("Нийт төлбөр: 36₮")).toBeInTheDocument();
});

const openOption = async () => {
  localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
  open("/option");
  await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" });
  fillContact();
};

test("захиалга илгээгдээгүй бол сагс үлдэж, дахин илгээхэд давхардахгүй", async () => {
  await openOption();
  api.createOrder.mockRejectedValueOnce(new Error("timeout"));
  click("button", "Захиалга илгээх");
  expect(await screen.findByText(/Захиалга илгээгдсэнгүй, сагс хэвээр байна/)).toBeInTheDocument();
  expect(savedCart()).toEqual({ 7: 2 });
  click("button", "Захиалга илгээх");
  await screen.findByRole("heading", { name: "Захиалга илгээгдлээ" });
  const [[first], [second]] = api.createOrder.mock.calls;
  expect(second.key).toBe(first.key);
});

test("захиалах үед үнэ өөрчлөгдсөн бол шинэ үнийг харуулна", async () => {
  await openOption();
  const message = "Цэс өөрчлөгдсөн байна. Сагсаа шалгаад дахин илгээнэ үү";
  api.createOrder.mockRejectedValueOnce({ response: { status: 409, data: { message } } });
  api.getFoods.mockResolvedValue([{ ...FOOD, price: 20 }]);
  click("button", "Захиалга илгээх");
  expect(await screen.findByText(new RegExp(message))).toBeInTheDocument();
  expect(screen.getByText("Нийт төлбөр: 40₮")).toBeInTheDocument();
});

test("админ ирсэн захиалгыг хараад дуусгана", async () => {
  open("/orders");
  const card = within((await screen.findByRole("heading", { name: "№4" })).closest("li"));
  expect(card.getByText("12-23 09:05")).toBeInTheDocument();
  expect(card.getByRole("link", { name: "9911 2233" })).toHaveAttribute("href", "tel:99112233");
  expect(card.getByText("Тэмдэглэл: Сонгиногүй")).toBeInTheDocument();
  expect(card.getByText("Ширээ: 2")).toBeInTheDocument();
  expect(card.getByText("Нийт: 12,034₮")).toBeInTheDocument();
  api.getOrders.mockResolvedValue([{ ...ORDER, accepted: 1 }]);
  click("button", "Хүлээн авах: захиалга 4");
  expect(await screen.findByText("Бэлтгэж байна")).toBeInTheDocument();
  expect(api.updateOrder).toHaveBeenLastCalledWith(4, { accepted: true });
  api.getOrders.mockResolvedValue([{ ...ORDER, accepted: 1, paid: 1 }]);
  fireEvent.click(screen.getByLabelText("Төлбөр орсон: захиалга 4"));
  await waitFor(() => expect(screen.getByLabelText("Төлбөр орсон: захиалга 4")).toBeChecked());
  expect(api.updateOrder).toHaveBeenLastCalledWith(4, { paid: true });
  api.getOrders.mockResolvedValue([{ ...ORDER, accepted: 1, paid: 1, status: "done" }]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Дууссан: захиалга 4" })).toBeEnabled());
  click("button", "Дууссан: захиалга 4");
  expect(await screen.findByText("Дуусаагүй захиалга алга.")).toBeInTheDocument();
  expect(api.updateOrder).toHaveBeenLastCalledWith(4, { status: "done" });
  click("button", "Бүгд");
  expect(screen.getByRole("button", { name: "Буцааж нээх: захиалга 4" })).toBeInTheDocument();
});

test("анализ хуудсанд дүн, их захиалсан хоол гарна", async () => {
  api.getStats.mockResolvedValue({
    ...NO_STATS, all: { orders: 3, revenue: 52000 }, days: DAYS.map((day, i) => (i === 5 ? { ...day, orders: 2, revenue: 40000 } : day)), top: [{ name: "Бууз", count: 6, revenue: 9000 }],
  });
  open("/piechart");
  expect(await screen.findByText("52,000₮")).toBeInTheDocument();
  expect(screen.getByText("6 ширхэг, 9,000₮")).toBeInTheDocument();
  const week = within(screen.getByRole("list", { name: "Сүүлийн 7 хоногийн дүн" })).getAllByRole("listitem").map((day) => day.textContent);
  expect(week[5]).toBe("Мяг 12/2240,000₮ (2)");
  expect(week[6]).toBe("Өнөөдөр0₮ (0)");
});

const pick = (file) => fireEvent.change(screen.getByLabelText("Хоолны зураг"), { target: { files: [file] } });

test("сонгосон зургийг хоолтой хамт илгээж, зураг биш файлыг авахгүй", async () => {
  open("/create");
  await screen.findByRole("heading", { level: 1, name: "Хоол нэмэх" });
  pick(new File(["x"], "menu.pdf", { type: "application/pdf" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("PNG, JPG эсвэл WebP зураг сонгоно уу.");
  pick(new File(["abc"], "buuz.png", { type: "image/png" }));
  expect(await screen.findByRole("img", { name: "Сонгосон зураг" })).toHaveAttribute("src", "data:image/png;base64,YWJj");
  type(/Хоолны нэр/, "Бууз");
  type(/Үнэ/, "1500");
  click("button", "Хоол нэмэх");
  await waitFor(() => expect(api.createFood).toHaveBeenCalledWith(expect.objectContaining({ name: "Бууз", price: 1500, image: "data:image/png;base64,YWJj" })));
});

test("том зургийг 1600 цэг болгож багасгана", async () => {
  const drawImage = jest.fn();
  global.createImageBitmap = jest.fn().mockResolvedValue({ width: 4000, height: 3000, close: () => {} });
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage });
  const small = new Blob(["s"], { type: "image/jpeg" });
  jest.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(small));
  try {
    expect(await shrinkImage(new File(["x".repeat(50)], "a.jpg", { type: "image/jpeg" }))).toBe(small);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 1200);
  } finally {
    delete global.createImageBitmap;
  }
});

test("дууссан хоолыг зочин захиалж чадахгүй, сагснаас хасагдана", async () => {
  localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
  api.getFoods.mockResolvedValue([{ ...FOOD, available: 0 }, { ...FOOD, id: 8, productName: "Бууз", available: 1 }]);
  open("/");
  const soldOut = (await screen.findByRole("heading", { level: 3, name: "Хуушуур" })).closest("article");
  expect(within(soldOut).getByText("Дууссан")).toBeInTheDocument();
  expect(within(soldOut).queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "Бууз" })).toBeInTheDocument(); // онцлох хоол нь байгаа хоол
  expect(screen.getByRole("link", { name: "Сагс, 0 хоол" })).toBeInTheDocument();
});

test("админ хоолыг хайж, дууссан гэж тэмдэглэнэ", async () => {
  open("/form");
  fireEvent.change(await screen.findByLabelText("Хоол хайх"), { target: { value: "хууш" } });
  expect(screen.queryByText("Цуйван")).not.toBeInTheDocument();
  api.getFoods.mockResolvedValue([{ ...FOOD, available: 0 }]);
  const toggle = screen.getByLabelText("Захиалж болно: Хуушуур");
  expect(toggle).toBeChecked();
  fireEvent.click(toggle);
  expect(await screen.findByText("«Хуушуур» дууссан гэж харагдана")).toBeInTheDocument();
  expect(api.setFoodAvailable).toHaveBeenCalledWith(7, false);
  await waitFor(() => expect(screen.getByLabelText("Захиалж болно: Хуушуур")).not.toBeChecked());
  type("Хоол хайх", "пицца");
  expect(screen.getByText("Хайлтад тохирох хоол алга.")).toBeInTheDocument();
});

test("хоол хадгалсны дараа мэдэгдэл гарна", async () => {
  open("/edit/7");
  await screen.findByLabelText(/Хоолны нэр/);
  click("button", "Хадгалах");
  expect(await screen.findByText("«Хуушуур» хадгалагдлаа")).toBeInTheDocument();
});

test("тойм хуудсанд хүлээгдэж байгаа захиалга, цэсэнд тоо нь гарна", async () => {
  open("/adminb");
  expect(await screen.findByText("№4, Бат")).toBeInTheDocument();
  expect(screen.getByText("2 × Хуушуур, 1 × Бууз")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Захиалгууд, 1 шинэ" })).toHaveAttribute("href", "/orders");
  expect(within(screen.getByRole("navigation", { name: "Админ цэс" })).getAllByRole("link")).toHaveLength(5);
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Тойм" })).toHaveAttribute("aria-current", "page");
});

test("өөр админ хуудсан дээр байхад шинэ захиалгыг мэдэгдэнэ", async () => {
  jest.useFakeTimers();
  try {
    open("/form");
    await screen.findByRole("link", { name: "Захиалгууд, 1 шинэ" });
    expect(screen.queryByText("Шинэ захиалга ирлээ")).not.toBeInTheDocument();
    api.getWaiting.mockResolvedValue({ count: 2, latest: 5, feedback: 1 });
    act(() => { jest.advanceTimersByTime(15000); });
    expect(await screen.findByText("Шинэ захиалга ирлээ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Захиалгууд, 2 шинэ" })).toBeInTheDocument();
  } finally {
    cleanup();
    jest.useRealTimers();
  }
});

test("захиалгыг утас, нэр, хоолоор хайна", async () => {
  open("/orders");
  await screen.findByRole("heading", { name: "№4" });
  for (const text of ["99112233", "бат", "бууз", "4", "№4"]) {
    type("Захиалга хайх", text);
    expect(screen.getByRole("heading", { name: "№4" })).toBeInTheDocument();
  }
  type("Захиалга хайх", "88");
  expect(screen.getByText("Хайлтад тохирох захиалга алга.")).toBeInTheDocument();
});

test("нэвтрэлтийн хугацаа дуусвал тайлбартай нэвтрэх хуудас руу илгээнэ", async () => {
  open("/form");
  await screen.findByRole("heading", { level: 1, name: "Хоолны жагсаалт" });
  act(() => { api.onSignedOut.mock.calls[0][0](); });
  expect(await screen.findByText("Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.")).toBeInTheDocument();
});

test("хоолыг хайж, олдохгүй бол буцаах боломж гарна", async () => {
  open("/");
  await screen.findByRole("heading", { level: 3, name: "Хуушуур" });
  type("Хоол хайх", "ХУУШ");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  type("Хоол хайх", "пицца");
  expect(screen.getByText("«пицца» гэсэн хоол олдсонгүй.")).toBeInTheDocument();
  click("button", "Бүх хоолыг харах");
  expect(screen.getAllByRole("article").length).toBeGreaterThan(10);
});

test("хоолны хуудаснаас орцыг харж, сагсанд нэмнэ", async () => {
  open("/");
  fireEvent.click(await screen.findByRole("link", { name: "Хуушуур" }));
  await screen.findByRole("heading", { level: 1, name: "Хуушуур" });
  expect(within(screen.getByRole("list", { name: "Орц" })).getByText("Үхрийн мах")).toBeInTheDocument();
  click("button", "Сагсанд нэмэх, Хуушуур");
  expect(screen.getByRole("link", { name: "Сагс, 1 хоол" })).toBeInTheDocument();
  expect(document.title).toBe("Хуушуур | Хоол");
});

test("захиалсны дараа төлөвөө хуудас дахин ачаалсан ч харна", async () => {
  await openOption();
  click("button", "Захиалга илгээх");
  await screen.findByRole("heading", { name: "Захиалга илгээгдлээ" });
  const { key } = api.createOrder.mock.calls[0][0];
  const seen = { id: 31, createdAt: ORDER.createdAt, total: 24, status: "new", accepted: 0, paid: 0, items: ORDER.items };
  api.trackOrder.mockResolvedValue(seen);
  reload("/my-orders");
  expect(await screen.findByText("Илгээгдсэн")).toBeInTheDocument();
  expect(api.trackOrder).toHaveBeenCalledWith(key);
  cleanup();
  api.trackOrder.mockResolvedValue({ ...seen, accepted: 1 });
  open("/my-orders");
  expect(await screen.findByText("Бэлтгэж байна")).toBeInTheDocument();
  cleanup();
  api.trackOrder.mockResolvedValue({ ...seen, status: "done", paid: 1 });
  open("/my-orders");
  expect(await screen.findByText("Бэлэн болсон")).toBeInTheDocument();
  expect(screen.getByText("Нийт: 24₮, төлөгдсөн")).toBeInTheDocument();
});

test("серверт байхгүй болсон захиалга алдаа болохгүй, холболт тасарвал мэдэгдэнэ", async () => {
  localStorage.setItem("food-orders", JSON.stringify([{ id: 1, key: "a" }, { bad: true }]));
  api.trackOrder.mockRejectedValue({ response: { status: 404 } });
  open("/my-orders");
  expect(await screen.findByText("Одоогоор захиалга алга.")).toBeInTheDocument();
  cleanup();
  api.trackOrder.mockRejectedValue(new Error("offline"));
  open("/my-orders");
  expect(await screen.findByText(/Төлөвийг шинэчилж чадсангүй/)).toBeInTheDocument();
});

test("санал серверт хадгалагдаж, имэйл очоогүй ч амжилттай гэж харагдана", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(emailjs, "send").mockRejectedValue(new Error("no mail"));
  open("/feedback");
  type(/Нэр/, "Бат");
  type(/Имэйл/, "bat@example.com");
  type(/Гарчиг/, "Амттай");
  type(/Санал хүсэлт/, "Баярлалаа");
  api.sendFeedback.mockRejectedValueOnce(new Error("offline"));
  click("button", "Илгээх");
  expect(await screen.findByText(/Санал илгээгдсэнгүй/)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/Гарчиг/)).toHaveValue("Амттай");
  click("button", "Илгээх");
  expect(await screen.findByText("Таны санал илгээгдлээ")).toBeInTheDocument();
  expect(api.sendFeedback).toHaveBeenLastCalledWith({ name: "Бат", email: "bat@example.com", subject: "Амттай", message: "Баярлалаа" });
});

test("админ саналыг уншаад тэмдэглэнэ", async () => {
  open("/messages");
  expect(await screen.findByText("Амттай байлаа")).toBeInTheDocument();
  api.getFeedback.mockResolvedValue([{ ...MESSAGE, seen: 1 }]);
  click("button", "Уншсан: Талархал");
  expect(await screen.findByRole("button", { name: "Уншаагүй болгох: Талархал" })).toBeInTheDocument();
  expect(api.setFeedbackSeen).toHaveBeenCalledWith(2, true);
});

test("ширээнээсээ бэлнээр захиалахад төлбөрийн хуудасгүйгээр шууд илгээгдэнэ", async () => {
  localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
  open("/option");
  await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" });
  fillContact();
  click("radio", /Ширээнд/);
  click("radio", /Бэлнээр/);
  click("button", "Захиалга илгээх");
  expect(screen.getByText("Ширээний дугаараа оруулна уу.")).toBeInTheDocument();
  expect(screen.getByLabelText("Ширээний дугаар")).toHaveFocus();
  expect(api.createOrder).not.toHaveBeenCalled();
  type("Ширээний дугаар", " 5 ");
  api.createOrder.mockRejectedValueOnce(new Error("offline"));
  click("button", "Захиалга илгээх");
  expect(await screen.findByText(/сагс хэвээр байна/)).toBeInTheDocument();
  click("button", "Захиалга илгээх");
  expect(await screen.findByText("Төлбөрөө хоолоо авахдаа бэлнээр төлнө.")).toBeInTheDocument();
  expect(api.createOrder).toHaveBeenLastCalledWith(expect.objectContaining({ table: "5", payment: "cash", name: "Бат" }));
  api.trackOrder.mockResolvedValue({ id: 31, createdAt: ORDER_AT, total: 24, tableName: "5", payment: "cash", status: "new", accepted: 0, paid: 0, items: ORDER.items });
  click("link", "Төлөвийг харах");
  expect(await screen.findByText("Нийт: 24₮, бэлнээр төлнө")).toBeInTheDocument();
  expect(screen.getByText("Ширээ: 5")).toBeInTheDocument();
});

describe("онлайн хаяг дээр", () => {
  const mocked = jest.requireMock("./api");
  const realUrl = mocked.API_URL;
  beforeEach(() => { mocked.API_URL = "/api"; });
  afterEach(() => { mocked.API_URL = realUrl; });

  test("картын туршилтын хуудас гарахгүй", async () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
    open("/card");
    await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" });
    expect(screen.getAllByRole("radio")).toHaveLength(3); // авах газар 2, бэлнээр 1
    expect(screen.queryByRole("radio", { name: /Карт/ })).not.toBeInTheDocument();
  });

  test("эзэн кодоороо эхний админаа үүсгэнэ", async () => {
    api.getSession.mockResolvedValue(GUEST);
    api.setupAdmin.mockRejectedValueOnce({ response: { data: { message: "Код буруу байна" } } }).mockResolvedValue({});
    open("/setup");
    await screen.findByRole("heading", { level: 1, name: "Эхний админ үүсгэх" });
    click("button", "Админ үүсгэх");
    expect(screen.getByText("Тохируулах кодоо оруулна уу.")).toBeInTheDocument();
    expect(api.setupAdmin).not.toHaveBeenCalled();
    type("Тохируулах код", " my-long-code ");
    type("Нэр", "Эзэн");
    type("Имэйл", "owner@example.com");
    type("Нууц үг", "Abcdefg1");
    click("button", "Админ үүсгэх");
    expect(await screen.findByText("Код буруу байна")).toBeInTheDocument();
    click("button", "Админ үүсгэх");
    expect(await screen.findByRole("heading", { level: 1, name: "Нэвтрэх" })).toBeInTheDocument();
    expect(api.setupAdmin).toHaveBeenLastCalledWith({ code: "my-long-code", name: "Эзэн", email: "owner@example.com", password: "Abcdefg1" });
  });
});

describe("онлайнд мэдээллийн сан холбогдоогүй үед", () => {
  const mocked = jest.requireMock("./api");
  const realUrl = mocked.API_URL;
  beforeEach(() => {
    mocked.API_URL = "/api";
    api.getFoods.mockRejectedValue(new Error("no database"));
    api.getSession.mockResolvedValue({ off: true });
  });
  afterEach(() => { mocked.API_URL = realUrl; });

  test("цэс нээгдэж, захиалга авахгүйг хэлнэ", async () => {
    open("/");
    fireEvent.click(await screen.findByRole("button", { name: "Сагсанд нэмэх, Цуйван" }));
    expect(await screen.findByText(/Үзүүлэх хувилбар/)).toBeInTheDocument();
    click("link", "Сагс, 1 хоол");
    fireEvent.click(await screen.findByRole("link", { name: "Захиалга баталгаажуулах" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Энэ хэсэг хараахан нээгдээгүй" })).toBeInTheDocument();
  });

  test.each(["/qpay", "/card", "/feedback", "/login", "/signup", "/setup", "/my-orders", "/adminb"])("%s хаалттай", async (path) => {
    open(path);
    expect(await screen.findByRole("heading", { level: 1, name: "Энэ хэсэг хараахан нээгдээгүй" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "QPay QR код" })).not.toBeInTheDocument();
  });
});

test("серверийн хаягийг зөвхөн компьютер, дотоод сүлжээнд таамаглана", () => {
  expect(api.serverUrl("localhost")).toBe("http://localhost:8081");
  expect(api.serverUrl("192.168.1.5")).toBe("http://192.168.1.5:8081");
  expect(api.serverUrl("food-restaurand.vercel.app")).toBe("/api");
});

// Сервер ажиллахгүй, цэс өөрчлөгдсөн, холболт тасарсан үеийн тестүүд
const failWith = (status, message) => ({ response: { status, data: { message } } });
const fillCart = (items = { 7: 2 }) => localStorage.setItem(CART_KEY, JSON.stringify(items));
const saveGuest = () => sessionStorage.setItem("food-contact", JSON.stringify({ name: "Бат", phone: "99112233", note: "", table: "" }));

test.each(["/option", "/qpay", "/card"])("цэс ачаалагдаагүй бол %s жишээ үнээр төлүүлэхгүй, дахин оролдоход нээгдэнэ", async (path) => {
  fillCart({ [PRODUCTS[0].id]: 1 });
  saveGuest();
  api.getFoods.mockRejectedValue(failWith(503, "Мэдээллийн сантай холбогдсонгүй"));
  open(path);
  expect(await screen.findByText(/Төлбөр битгий шилжүүлээрэй/)).toBeInTheDocument();
  expect(screen.queryByRole("img", { name: "QPay QR код" })).not.toBeInTheDocument();
  expect(screen.queryByText(/Нийт төлбөр/)).not.toBeInTheDocument();
  api.getFoods.mockResolvedValue([{ ...FOOD, id: PRODUCTS[0].id, price: 9000 }]);
  click("button", "Дахин оролдох");
  expect(await screen.findByText("Нийт төлбөр: 9,000₮")).toBeInTheDocument();
});

test("цэс ачаалагдаагүйг зочинд хэлж, дахин оролдоход жинхэнэ цэс гарна", async () => {
  api.getFoods.mockRejectedValue(new Error("offline"));
  open("/");
  expect(await screen.findByText(/Жишээ цэс, үнэ харагдаж байна/)).toBeInTheDocument();
  api.getFoods.mockResolvedValue([FOOD]);
  click("button", "Дахин оролдох");
  expect(await screen.findByRole("heading", { level: 3, name: "Хуушуур" })).toBeInTheDocument();
  expect(screen.queryByText(/Жишээ цэс, үнэ/)).not.toBeInTheDocument();
});

test("нэг удаа ачаалагдсан цэс дараа нь холболт тасарсан ч хэвээр үлдэнэ", async () => {
  api.getFoods.mockResolvedValue([FOOD]);
  open("/cart");
  await screen.findByText("Захиалга хоосон байна");
  api.getFoods.mockRejectedValue(new Error("offline"));
  click("link", "Цэс үзэх");
  await waitFor(() => expect(api.getFoods).toHaveBeenCalledTimes(2));
  await act(async () => {});
  expect(screen.getByRole("heading", { level: 3, name: "Хуушуур" })).toBeInTheDocument();
  expect(screen.queryByText(/Жишээ цэс, үнэ/)).not.toBeInTheDocument();
});

test("хариу ирээгүй захиалгыг хуудас дахин ачаалаад илгээхэд хоёр дахь захиалга үүсэхгүй", async () => {
  await openOption();
  api.createOrder.mockRejectedValueOnce(new Error("timeout")); // сервер хадгалсан, хариу нь замдаа алга болсон
  click("button", "Захиалга илгээх");
  await screen.findByText(/сагс хэвээр байна/);
  reload("/option"); // нэр, утас алга болохгүй
  fireEvent.click(await screen.findByRole("button", { name: "Захиалга илгээх" }));
  await screen.findByRole("heading", { name: "Захиалга илгээгдлээ" });
  const [[first], [second]] = api.createOrder.mock.calls;
  expect(second).toEqual(first);
});

test("өөр захиалга, мөн амжилттай илгээсний дараах ижил захиалга шинэ түлхүүртэй", async () => {
  const sendOne = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Захиалга илгээх" }));
    await act(async () => {});
  };
  saveGuest();
  fillCart({ 7: 2 });
  api.createOrder.mockRejectedValueOnce(new Error("timeout"));
  open("/option");
  await sendOne();
  cleanup();
  fillCart({ 7: 3 });
  open("/option");
  await sendOne();
  cleanup();
  fillCart({ 7: 3 });
  open("/option");
  await sendOne();
  expect(new Set(api.createOrder.mock.calls.map(([order]) => order.key)).size).toBe(3);
});

test.each(["/qpay", "/option"])("%s дээр сүүлийн хоол нь дууссан бол яагаад илгээгдээгүйг хэлнэ", async (path) => {
  fillCart();
  saveGuest();
  open(path);
  const message = "Цэс өөрчлөгдсөн байна. Сагсаа шалгаад дахин илгээнэ үү";
  if (path === "/option") fireEvent.click(await screen.findByRole("radio", { name: /Бэлнээр/ }));
  api.createOrder.mockRejectedValueOnce(failWith(409, message));
  api.getFoods.mockResolvedValue([{ ...FOOD, available: 0 }]);
  fireEvent.click(await screen.findByRole("button", { name: "Захиалга илгээх" }));
  expect(await screen.findByText("Захиалга хоосон байна")).toBeInTheDocument();
  expect(screen.getByText(new RegExp(message))).toBeInTheDocument();
  expect(screen.queryByText(/сагс хэвээр/)).not.toBeInTheDocument(); // сагс өөрчлөгдсөн
});

test("утасны дугаарт 8 цифр байхгүй бол илгээхгүй", async () => {
  fillCart();
  open("/option");
  await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" });
  type("Нэр", "Бат");
  for (const wrong of ["", "991122", "9911 22-3", "--------", "+(976) 99", "утас 99112233"]) {
    type("Утасны дугаар", wrong);
    click("button", "Захиалга илгээх");
    expect(screen.getByText("Утасны дугаараа 8 оронтой оруулна уу.")).toBeInTheDocument();
  }
  type("Утасны дугаар", "+976 9911-2233");
  click("button", "Захиалга илгээх");
  expect(await screen.findByRole("heading", { level: 1, name: "Захиалга илгээгдлээ" })).toBeInTheDocument();
});

test("нэр, үнэ нь адил хоёр хоолтой захиалга админд бүтнээрээ харагдана", async () => {
  api.getOrders.mockResolvedValue([{ ...ORDER, items: [{ name: "Бууз", price: 10, count: 1 }, { name: "Бууз", price: 10, count: 3 }] }]);
  open("/orders");
  expect(await screen.findByText("3 ×")).toBeInTheDocument();
  expect(screen.getByText("1 ×")).toBeInTheDocument();
  expect(console.error.mock.calls.map(([text]) => String(text)).filter((text) => text.startsWith("Warning"))).toEqual([]);
});

test("QPay холбогдоогүй бол зочинд санал болгохгүй, бэлнээр илгээнэ", async () => {
  await openOption();
  expect(screen.queryByRole("radio", { name: /QPay/ })).not.toBeInTheDocument();
  expect(screen.getByRole("radio", { name: /Бэлнээр/ })).toBeChecked();
  click("button", "Захиалга илгээх");
  expect(await screen.findByText("Төлбөрөө хоолоо авахдаа бэлнээр төлнө.")).toBeInTheDocument();
  expect(api.createOrder.mock.calls[0][0]).toMatchObject({ payment: "cash", total: 24 });
});

test("сагсанд 99-өөс олон хоол орохгүй, 0 бичвэл хасагдана", async () => {
  fillCart({ 7: 98 });
  open("/cart");
  const plus = await screen.findByRole("button", { name: "Хуушуур: нэгийг нэмэх" });
  fireEvent.click(plus);
  expect(plus).toBeDisabled();
  expect(savedCart()).toEqual({ 7: 99 });
  const count = screen.getByLabelText("Хуушуур: тоо ширхэг");
  fireEvent.change(count, { target: { value: "-3.5a7" } });
  expect(count).toHaveValue("35");
  fireEvent.change(count, { target: { value: "0" } });
  fireEvent.keyDown(count, { key: "Enter" });
  expect(screen.getByText("Захиалга хоосон байна")).toBeInTheDocument();
  expect(savedCart()).toEqual({});
});

test("сагснаас нэг хоолыг хасахад бусад нь үлдэж, нийт дүн шинэчлэгдэнэ", async () => {
  fillCart({ 7: 2, 8: 1 });
  api.getFoods.mockResolvedValue([FOOD, { ...FOOD, id: 8, productName: "Бууз", price: 1000.5 }]);
  open("/cart");
  expect(await screen.findByText("Нийт төлбөр: 1,024.5₮")).toBeInTheDocument();
  click("button", "Хуушуур: захиалгаас хасах");
  expect(screen.getByText("Нийт төлбөр: 1,000.5₮")).toBeInTheDocument();
  expect(savedCart()).toEqual({ 8: 1 });
});

test("ачаалагдаагүй зургийн оронд дүрс гарч, шинэ зураг ирвэл түүнийг харуулна", async () => {
  api.getFoods.mockResolvedValue([{ ...FOOD, productImage: "/uploads/a.png" }]);
  open("/food/7");
  const picture = await screen.findByRole("img", { name: "Хуушуур" });
  expect(picture).toHaveAttribute("src", `${api.API_URL}/uploads/a.png`);
  fireEvent.error(picture);
  expect(screen.getByRole("img", { name: "Хуушуур" }).tagName).toBe("DIV");
  api.getFoods.mockResolvedValue([{ ...FOOD, productImage: "/uploads/b.png" }]);
  fireEvent.click(screen.getAllByRole("link", { name: "Хоолны цэс" }).at(-1));
  await waitFor(() => expect(screen.getAllByRole("img", { name: "Хуушуур" })[0]).toHaveAttribute("src", `${api.API_URL}/uploads/b.png`));
});

test("админы өөрчлөлт хадгалагдаагүй бол хуучин төлөв үлдэж, мэдэгдэнэ", async () => {
  open("/orders");
  api.updateOrder.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(await screen.findByRole("button", { name: "Хүлээн авах: захиалга 4" }));
  expect(await screen.findByText("Төлөвийг сольж чадсангүй. Дахин оролдоно уу.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Хүлээн авах: захиалга 4" })).toBeEnabled();
  cleanup();
  open("/form");
  api.setFoodAvailable.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(await screen.findByLabelText("Захиалж болно: Хуушуур"));
  expect(await screen.findByText("Төлөвийг сольж чадсангүй. Дахин оролдоно уу.")).toBeInTheDocument();
  cleanup();
  api.updateFood.mockRejectedValueOnce(failWith(413, "Илгээсэн өгөгдөл хэт том байна"));
  open("/edit/7");
  fireEvent.click(await screen.findByRole("button", { name: "Хадгалах" }));
  expect(await screen.findByText(/Оруулсан мэдээлэл хэвээр байна. Илгээсэн өгөгдөл хэт том/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Хоолны нэр/)).toHaveValue("Хуушуур");
});

test.each([["/adminb", "getStats"], ["/orders", "getOrders"], ["/messages", "getFeedback"], ["/piechart", "getStats"], ["/read/7", "getFood"]])(
  "%s ачаалагдаагүй бол дахин оролдож болно", async (path, call) => {
    api[call].mockRejectedValueOnce(failWith(500));
    open(path);
    fireEvent.click(await screen.findByRole("button", { name: "Дахин оролдох" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Дахин оролдох" })).not.toBeInTheDocument());
  });

test("сервер түр унтарсан бол админ хуудас нэвтрэх рүү биш, дахин оролдох руу хөтөлнө", async () => {
  api.getSession.mockRejectedValueOnce(failWith(503));
  open("/orders");
  fireEvent.click(await screen.findByRole("button", { name: "Дахин оролдох" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Захиалгууд" })).toBeInTheDocument();
});

test("зочин эрхтэй хүнд админ хуудас нээгдэхгүй", async () => {
  api.getSession.mockResolvedValue(VISITOR);
  open("/orders");
  expect(await screen.findByRole("heading", { name: "Зөвхөн админд нээлттэй" })).toBeInTheDocument();
  expect(api.getOrders).not.toHaveBeenCalled();
});

test("админ үүсгэж байх үед буруу имэйл, сул нууц үгийг серверт илгээхгүй", async () => {
  api.getSession.mockResolvedValue(GUEST);
  open("/setup");
  await screen.findByRole("heading", { level: 1, name: "Эхний админ үүсгэх" });
  type("Тохируулах код", "my-long-code");
  type("Нэр", "Эзэн");
  type("Имэйл", "owner@example");
  type("Нууц үг", "password");
  click("button", "Админ үүсгэх");
  expect(screen.getByLabelText("Имэйл")).toBeInvalid();
  expect(screen.getByLabelText("Нууц үг")).toBeInvalid();
  expect(screen.getByLabelText("Имэйл")).toHaveFocus();
  expect(api.setupAdmin).not.toHaveBeenCalled();
});

describe("QPay холбогдсон үед", () => {
  const INVOICE = { paid: false, test: true, qrImage: "iVBORw0KGgo=", banks: [{ name: "Хаан банк", logo: "", link: "khanbank://q?qPay_QRcode=1" }] };
  const TRACKED = { id: 31, createdAt: ORDER_AT, total: 24, tableName: "", payment: "qpay", status: "new", accepted: 0, paid: 0, testPaid: 0, items: [{ name: "Хуушуур", price: 12, count: 2 }] };
  beforeEach(() => {
    api.getQpayMode.mockResolvedValue("test");
    api.getQpayInvoice.mockResolvedValue(INVOICE);
    api.trackOrder.mockResolvedValue(TRACKED);
  });
  const orderAndPay = async () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
    open("/option");
    await screen.findByRole("button", { name: "Захиалаад төлөх" });
    fillContact();
    click("button", "Захиалаад төлөх");
  };

  test("захиалга илгээгдээд QR, банкны апп гарч, төлмөгц өөрөө шинэчлэгдэнэ", async () => {
    await orderAndPay();
    expect(await screen.findByRole("img", { name: "QPay QR код" })).toHaveAttribute("src", "data:image/png;base64,iVBORw0KGgo=");
    expect(api.createOrder.mock.calls[0][0]).toMatchObject({ payment: "qpay", total: 24 });
    expect(api.getQpayInvoice).toHaveBeenCalledWith(api.createOrder.mock.calls[0][0].key);
    expect(screen.getByRole("link", { name: "Хаан банк" })).toHaveAttribute("href", "khanbank://q?qPay_QRcode=1");
    expect(screen.getByText(/жинхэнэ мөнгө шилжихгүй/)).toBeInTheDocument();
    api.trackOrder.mockResolvedValue({ ...TRACKED, paid: 1, testPaid: 1 });
    Object.defineProperty(document, "hidden", { configurable: true, value: false }); // банкны аппаас буцаж ирсэн
    await waitFor(() => {
      fireEvent(document, new Event("visibilitychange"));
      expect(screen.getByRole("heading", { level: 1, name: "Төлбөр төлөгдлөө" })).toBeInTheDocument();
    });
    expect(api.checkQpayPaid).not.toHaveBeenCalled(); // QPay-ээс байнга асуухгүй
  });

  afterEach(() => { delete document.hidden; });

  test("төлбөр ороогүй бол хэлнэ, орсон бол баталгаажна", async () => {
    await orderAndPay();
    await screen.findByRole("img", { name: "QPay QR код" });
    api.checkQpayPaid.mockResolvedValueOnce(false);
    click("button", "Төлбөр шалгах");
    expect(await screen.findByText(/Төлбөр хараахан ороогүй байна/)).toBeInTheDocument();
    api.checkQpayPaid.mockResolvedValueOnce(true);
    api.trackOrder.mockResolvedValue({ ...TRACKED, paid: 1, testPaid: 0 });
    click("button", "Төлбөр шалгах");
    expect(await screen.findByRole("heading", { level: 1, name: "Төлбөр төлөгдлөө" })).toBeInTheDocument();
  });

  test("QPay хариулахгүй бол захиалга үлдсэнийг хэлж, дахин оролдоход QR гарна", async () => {
    api.getQpayInvoice.mockRejectedValueOnce({ response: { status: 502, data: { message: "QPay-тэй холбогдож чадсангүй." } } });
    await orderAndPay();
    expect(await screen.findByText(/Захиалга илгээгдсэн, гэхдээ төлбөрийн QR гарсангүй/)).toBeInTheDocument();
    click("button", "Дахин оролдох");
    expect(await screen.findByRole("img", { name: "QPay QR код" })).toBeInTheDocument();
    expect(api.createOrder).toHaveBeenCalledTimes(1);
  });

  test("тогтмол QR гарахгүй, дутуу төлбөрөө «Миний захиалга»-аас үргэлжлүүлнэ, өөр хөтчид нээгдэхгүй", async () => {
    sessionStorage.setItem("food-contact", JSON.stringify({ name: "Бат", phone: "99112233", note: "", table: "" }));
    localStorage.setItem(CART_KEY, JSON.stringify({ 7: 2 }));
    localStorage.setItem("food-orders", JSON.stringify([{ id: 31, key: "k" }]));
    open("/qpay");
    expect(await screen.findByRole("heading", { level: 1, name: "Захиалга баталгаажуулах" })).toBeInTheDocument();
    cleanup();
    open("/my-orders");
    fireEvent.click(await screen.findByRole("link", { name: "QPay-ээр төлөх: захиалга 31" }));
    expect(await screen.findByRole("img", { name: "QPay QR код" })).toBeInTheDocument();
    cleanup();
    open("/pay/99");
    expect(await screen.findByRole("heading", { level: 1, name: "Захиалга олдсонгүй" })).toBeInTheDocument();
  });

  test("админ туршилтын төлбөрийг жинхэнээс ялгаж харна", async () => {
    api.getOrders.mockResolvedValue([{ ...ORDER, paid: 1, testPaid: 1 }]);
    open("/orders");
    expect(await screen.findByText("Төлбөр орсон (туршилт)")).toBeInTheDocument();
  });
});
