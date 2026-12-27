import React, { useContext } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button, Paper, Typography } from "@mui/material";
import { ShopContext } from "../../context/shop-context";
import { money } from "../../format";

// Утсан дээр сагс үргэлж гарын дор байна. Компьютерт толгой хэсгийн сагс харагдаж байдаг.
export function CartBar() {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const count = getTotalCartCount();
  if (count === 0) return null;
  return (
    <Paper
      elevation={0}
      sx={{
        display: { xs: "flex", md: "none" }, position: "sticky", bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: "appBar", mt: 3, p: 1, pl: 2.5,
        borderRadius: "14px", bgcolor: "secondary.main", color: "secondary.contrastText", alignItems: "center", justifyContent: "space-between", gap: 2,
      }}
    >
      <Typography sx={{ fontWeight: 600 }}>{count} хоол, {money(getTotalCartAmount())}</Typography>
      <Button component={RouterLink} to="/cart" variant="contained">Сагс руу</Button>
    </Paper>
  );
}
