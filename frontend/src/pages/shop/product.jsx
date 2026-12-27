import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import Plate from "../../ui/Plate";
import { AddToCart } from "../../ui/Stepper";
import { money } from "../../format";

// Утсан дээр таваг зүүн талдаа байх мөр, өргөн дэлгэцэд таваг дээрээ байх багана.
export const productGridSx = {
  display: "grid",
  columnGap: { xs: 4, md: 5 },
  rowGap: { xs: 0, md: 6 },
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
};

export const Product = ({ data }) => {
  const { id, productName, price, description, productImage, soldOut } = data;

  return (
    <Box
      component="article"
      sx={{
        position: "relative", minWidth: 0, display: "grid", columnGap: 2, rowGap: 2,
        gridTemplateColumns: { xs: "104px minmax(0, 1fr)", md: "minmax(0, 1fr)" }, gridTemplateRows: { md: "auto 1fr" },
        py: { xs: 2, md: 0 }, borderBottom: { xs: 1, md: 0 }, borderColor: { xs: "divider", md: "divider" },
      }}
    >
      <Plate src={productImage} alt={productName} soldOut={soldOut} rim={3} lip={5} sx={{ width: { xs: 104, md: "100%" }, alignSelf: "start" }} />
      <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", overflowWrap: "anywhere" }}>
        <Typography variant="h6" component="h3">
          {/* Холбоос бүхэл мөрийг хамарна, доорх товчнууд түүний дээр байрлана. */}
          <Link component={RouterLink} to={`/food/${id}`} color="inherit" underline="hover" sx={{ "&::after": { content: '""', position: "absolute", inset: 0 } }}>
            {productName}
          </Link>
        </Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{description}</Typography>
        )}
        <Box sx={{ mt: "auto", pt: 0.75, minHeight: 52, display: "flex", flexWrap: "wrap", columnGap: 1, justifyContent: "space-between", alignItems: "center" }}>
          <Typography sx={{ fontWeight: 600, fontSize: "1.0625rem" }}>{money(price)}</Typography>
          {soldOut
            ? <Typography variant="body2" sx={{ fontWeight: 600, color: "text.secondary" }}>Дууссан</Typography>
            : <AddToCart compact id={id} name={productName} sx={{ position: "relative", zIndex: 1 }} />}
        </Box>
      </Box>
    </Box>
  );
};
