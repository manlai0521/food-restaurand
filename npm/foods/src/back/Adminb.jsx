import React from "react";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import PieChartOutlineIcon from "@mui/icons-material/PieChartOutline";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import LinkHub from "./LinkHub";

const LINKS = [
  { to: "/choose", label: "Сонголт", Icon: PeopleOutlinedIcon },
  { to: "/", label: "Хоолны цэс", Icon: RestaurantMenuIcon },
  { to: "/form", label: "Хоол нэмэх", Icon: AddIcon },
  { to: "/piechart", label: "Анализ", Icon: PieChartOutlineIcon },
  { to: "/cart1", label: "Сагс", Icon: ShoppingBagOutlinedIcon },
];

export const Adminb = () => <LinkHub title="Админ цэс" links={LINKS} />;
