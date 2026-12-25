import React from "react";
import { Box } from "@mui/material";
import { palette } from "../theme";
import FoodImage from "./FoodImage";

// Хөх хүрээтэй цагаан таваг. rim: хүрээний зузаан, lip: зураг хүртэлх цагаан ирмэг (px).
export default function Plate({ soldOut = false, rim = 2, lip = 5, imageSx, sx, ...image }) {
  return (
    <Box sx={{ aspectRatio: "1", borderRadius: "50%", flexShrink: 0, bgcolor: palette.enamel, border: `${rim}px solid ${palette.rim}`, p: `${lip}px`, boxSizing: "border-box", ...sx }}>
      <FoodImage {...image} sx={{ height: "100%", borderRadius: "50%", ...(soldOut && { filter: "grayscale(1)", opacity: 0.5 }), ...imageSx }} />
    </Box>
  );
}
