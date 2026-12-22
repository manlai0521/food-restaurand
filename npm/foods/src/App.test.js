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
  deleteFood: jest.fn(), signup: jest.fn(), logout: jest.fn(), getSession: jest.fn(),
}));

const FOOD = { id: 7, productName: "Хуушуур", price: 12, description: "Үхрийн мах", productType: "2-р хоол", productImage: "" };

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
  [api.createFood, api.updateFood, api.deleteFood].forEach((fn) => fn.mockResolvedValue({}));
});
afterEach(() => { cleanup(); jest.restoreAllMocks(); jest.clearAllMocks(); });

test.each([
  ["/", "Халуун хоолоо сонгоод захиалаарай"], ["/products", "Халуун хоолоо сонгоод захиалаарай"],
  ["/product12", "Хоолны жагсаалт"], ["/cart", "Таны захиалга"], ["/cart1", "Таны захиалга"],
  ["/option", "Төлбөрийн төрлөө сонгоно уу?"], ["/card", "Кредит карт"], ["/qpay", "Qpay"],
  ["/feedback", "Санал хүсэлт"], ["/login", "Нэвтрэх"], ["/signup", "Шинэ хаяг үүсгэх"],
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

test("бүртгүүлэх маягт утгыг илгээж, 404 үед тайлбарлана", async () => {
  api.signup.mockRejectedValue({ response: { status: 404 } });
  open("/signup");
  type("Нэр", "Бат");
  type("Имэйл", "bat@example.com");
  type("Нууц үг", "Abcdefg1");
  click("button", "Хаяг үүсгэх");
  expect(await screen.findByText(/серверт хараахан холбогдоогүй/)).toBeInTheDocument();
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
