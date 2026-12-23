import React from "react";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import PieChartOutlineIcon from "@mui/icons-material/PieChartOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import LinkHub from "./LinkHub";

const LINKS = [
  { to: "/orders", label: "Захиалгууд", note: "Ирсэн захиалгыг харах, дуусгах", Icon: ReceiptLongOutlinedIcon },
  { to: "/form", label: "Хоол удирдах", note: "Засах, устгах", Icon: EditOutlinedIcon },
  { to: "/create", label: "Хоол нэмэх", note: "Шинэ хоол, зурагтай", Icon: AddIcon },
  { to: "/piechart", label: "Анализ", note: "Захиалгын тоо, дүн", Icon: PieChartOutlineIcon },
  { to: "/", label: "Хоолны цэс", note: "Зочинд харагдах байдал", Icon: RestaurantMenuIcon },
];

export const Adminb = () => <LinkHub title="Админ цэс" links={LINKS} />;
