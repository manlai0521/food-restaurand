import React, { useContext } from "react";
import { Outlet } from "react-router-dom";
import { ShopContext } from "../context/shop-context";
import Loading from "./Loading";

// Сагс, төлбөрийн хуудсууд: цэс ирэхээс өмнө хуучин үнэ, хоосон сагс харуулахгүй.
export default function WaitForMenu() {
  const { menuLoading } = useContext(ShopContext);
  return menuLoading ? <Loading /> : <Outlet />;
}
