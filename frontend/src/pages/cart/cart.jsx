import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import { CartView } from "./cart-item";

export const Cart = () => (
  <CartView>
    <Button component={RouterLink} to="/option" variant="contained">Захиалга баталгаажуулах</Button>
    <Button component={RouterLink} to="/" variant="outlined" color="secondary">Нэмэлт захиалга</Button>
  </CartView>
);
