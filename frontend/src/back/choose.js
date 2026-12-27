import React from "react";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import LinkHub from "./LinkHub";

const LINKS = [
  { to: "/adminb", label: "Админ", note: "Цэсийн хоолыг удирдах", Icon: AdminPanelSettingsOutlinedIcon },
  { to: "/", label: "Хэрэглэгч", note: "Цэс үзэж, хоол сонгох", Icon: PersonOutlinedIcon },
];

export default function Choose() {
  return <LinkHub title="Хэрэглэгчийн төрөл" links={LINKS} large />;
}
