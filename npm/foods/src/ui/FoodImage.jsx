import React, { useState } from "react";
import { Box } from "@mui/material";
import RestaurantIcon from "@mui/icons-material/Restaurant";

// Зураггүй эсвэл ачаалагдаагүй үед хоосон рамк биш дүрс харуулна.
export default function FoodImage({ src, alt, loading = "lazy", sx }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const base = { width: "100%", display: "block", objectFit: "cover", bgcolor: "divider", ...sx };
  if (!src || failedSrc === src) {
    return (
      <Box role="img" aria-label={alt} sx={{ ...base, display: "grid", placeItems: "center", color: "text.secondary" }}>
        <RestaurantIcon fontSize="large" />
      </Box>
    );
  }
  return <Box component="img" decoding="async" src={src} alt={alt} loading={loading} onError={() => setFailedSrc(src)} sx={base} />;
}
