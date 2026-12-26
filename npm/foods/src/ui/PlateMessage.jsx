import React from "react";
import { Box, Typography } from "@mui/material";
import { palette } from "../theme";

// Зурагны оронд бичигтэй таваг. Хоосон таваг: сагс, захиалга байхгүй. label байвал дэлгэц уншигч түүнийг хэлнэ.
export function TextPlate({ children, caption, label }) {
  return (
    <Box
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      sx={{
        width: { xs: 168, sm: 208 }, aspectRatio: "1", flexShrink: 0, borderRadius: "50%", border: `5px solid ${palette.rim}`, bgcolor: palette.enamel,
        // Тавагны ёроол
        backgroundImage: `radial-gradient(closest-side, ${palette.glaze} 70%, ${palette.mist} 71%, transparent 72.5%)`,
        display: "grid", placeContent: "center", textAlign: "center", color: "secondary.main",
      }}
    >
      {caption && <Typography variant="body2" sx={{ fontWeight: 600 }}>{caption}</Typography>}
      {children && <Typography variant="h1" component="span" sx={{ fontSize: { xs: "3rem", sm: "3.75rem" } }}>{children}</Typography>}
    </Box>
  );
}

// Таваг, хажууд нь (утсанд доор нь) тайлбар, товч.
export default function PlateMessage({ plate = <TextPlate />, children }) {
  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "flex-start", sm: "center" }, gap: { xs: 3, sm: 5 } }}>
      {plate}
      <Box sx={{ minWidth: 0, display: "grid", gap: 2.5, justifyItems: "start" }}>{children}</Box>
    </Box>
  );
}
