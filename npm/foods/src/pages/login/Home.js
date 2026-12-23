import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/auth-context";
import RequireAdmin from "../../ui/RequireAdmin";
import Visitor from "./visitor";

// Нэвтэрсэн хүний нүүр. Нэвтрээгүй бол RequireAdmin нэвтрэх хуудас руу илгээнэ.
export default function Home() {
  const { user } = useAuth();
  if (!user) return <RequireAdmin />;
  return user.role === "admin" ? <Navigate to="/adminb" replace /> : <Visitor />;
}
