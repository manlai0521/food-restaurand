import fs from "fs";
import path from "path";
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import App from "./App";
import * as api from "./api";
import { PRODUCTS } from "./products";

jest.mock("./api", () => ({
  ...jest.requireActual("./api"),
  getFoods: jest.fn(), getFood: jest.fn(), createFood: jest.fn(), updateFood: jest.fn(),
  deleteFood: jest.fn(), signup: jest.fn(), login: jest.fn(), logout: jest.fn(), getSession: jest.fn(),
}));

const FOOD = { id: 7, productName: "Хуушуур", price: 12, description: "Үхрийн мах", productType: "2-р хоол", productImage: "" };

const ADMIN = { valid: true, name: "Эзэн", email: "owner@example.com", role: "admin" };
const VISITOR = { ...ADMIN, email: "guest@example.com", role: "visitor" };
const GUEST = { valid: false };

const open = (path) => {
  window.history.pushState({}, "", path);
  return render(<App />);
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (role, name) => fireEvent.click(screen.getByRole(role, { name }));

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  api.getFoods.mockResolvedValue([...PRODUCTS, FOOD].map((food, i) => (food === FOOD ? FOOD : { ...food, id: i + 100 })));
  api.getFood.mockResolvedValue(FOOD);
  api.getSession.mockResolvedValue(ADMIN);
  api.logout.mockResolvedValue(GUEST);
  [api.createFood, api.updateFood, api.deleteFood].forEach((fn) => fn.mockResolvedValue({}));
});
afterEach(() => { cleanup(); jest.restoreAllMocks(); jest.clearAllMocks(); });

test.each([
  ["/", "Халуун хоолоо сонгоод захиалаарай"], ["/products", "Халуун хоолоо сонгоод захиалаарай"],
  ["/product12", "Хоолны жагсаалт"], ["/cart", "Таны захиалга"], ["/cart1", "Таны захиалга"],
  ["/option", "Төлбөрийн төрлөө сонгоно уу?"], ["/card", "Кредит карт"], ["/qpay", "Qpay"],
  ["/feedback", "Санал хүсэлт"], ["/login", "Админ цэс"], ["/home", "Админ хуудас"], ["/signup", "Шинэ хаяг үүсгэх"],
  ["/admin", "Админ хуудас"], ["/visitor", "Тавтай морил"], ["/choose", "Хэрэглэгчийн төрөл"],
  ["/adminb", "Админ цэс"], ["/new", "Үндсэн цэс"], ["/form", "Хоолны жагсаалт"], ["/create", "Хоол нэмэх"],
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
  click("button", "Захиалах, Americano");
  click("button", "Захиалах (1), Americano");
  click("link", "Сагс, 2 хоол");
  expect(screen.getByText("Нийт төлбөр: 28")).toBeInTheDocument();

  const count = screen.getByLabelText("Americano: тоо ширхэг");
  fireEvent.change(count, { target: { value: "" } });
  expect(screen.getByText("Americano")).toBeInTheDocument();
  fireEvent.change(count, { target: { value: "5" } });
  fireEvent.blur(count);
  expect(screen.getByText("Нийт төлбөр: 70")).toBeInTheDocument();

  click("link", "Захиалга баталгаажуулах");
  fireEvent.click(screen.getByRole("link", { name: /Карт/ }));
  click("button", "Зөвшөөрөх");
  expect(screen.getByText("Картын дугаар буруу байна")).toBeInTheDocument();
  type(/Картын дугаар/, "4242424242424242");
  type(/Картын нэр/, "TEST");
  type(/Дуусах хугацаа/, "1299");
  type(/CVC/, "123");
  click("button", "Зөвшөөрөх");
  expect(await screen.findByRole("heading", { name: "Захиалга баталгаажлаа" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Сагс, 0 хоол" })).toBeInTheDocument();
});

test("сагсны тоо 0-ээс доош орохгүй", () => {
  open("/");
  click("button", `Захиалах, ${PRODUCTS[0].productName}`);
  click("link", "Сагс, 1 хоол");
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

const ADMIN_PATHS = ["/admin", "/adminb", "/new", "/form", "/product12", "/create", "/read/7", "/edit/7", "/piechart", "/cart1"];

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
