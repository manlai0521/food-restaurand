import React from "react";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import PieChartOutlineIcon from "@mui/icons-material/PieChartOutline";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import LinkHub from "./LinkHub";

const LINKS = [
  { to: "/", label: "Хоолны цэс", Icon: RestaurantMenuIcon },
  { to: "/form", label: "Хоол нэмэх", Icon: AddIcon },
  { to: "/piechart", label: "Анализ", Icon: PieChartOutlineIcon },
  { to: "/cart", label: "Сагс", Icon: ShoppingBagOutlinedIcon },
];

export default function New() {
  return <LinkHub title="Үндсэн цэс" links={LINKS} />;
}
