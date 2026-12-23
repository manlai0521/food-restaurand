import React from "react";
import { Box, Button, Card, Typography } from "@mui/material";
import FoodImage from "../../ui/FoodImage";
import { AddToCart } from "../../ui/Stepper";
import { money } from "../../format";

export const Product = ({ data }) => {
  const { id, productName, productType, price, description, productImage, soldOut } = data;

  return (
    <Card component="article" sx={{ height: "100%", minWidth: 0, display: "flex", flexDirection: "column" }}>
      <FoodImage src={productImage} alt={productName} sx={{ aspectRatio: "4 / 3", ...(soldOut && { filter: "grayscale(1)", opacity: 0.55 }) }} />
      <Box sx={{ p: 2.5, flexGrow: 1, display: "flex", flexDirection: "column", overflowWrap: "anywhere" }}>
        <Typography variant="h6" component="h3">{productName}</Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Орц: {description}</Typography>
        )}
        <Box sx={{ mt: "auto", pt: 2, display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between", alignItems: "baseline" }}>
          <Typography sx={{ fontWeight: 600 }}>{money(price)}</Typography>
          <Typography variant="body2" color="text.secondary">{productType}</Typography>
        </Box>
        {soldOut
          ? <Button disabled variant="outlined" sx={{ mt: 2 }} aria-label={`Дууссан, ${productName}`}>Дууссан</Button>
          : <AddToCart id={id} name={productName} sx={{ mt: 2 }} />}
      </Box>
    </Card>
  );
};
