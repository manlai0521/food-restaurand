import React, { useContext } from "react";
import { Box, Button, Card, Typography } from "@mui/material";
import FoodImage from "../../ui/FoodImage";
import { ShopContext } from "../../context/shop-context";

// Хоолны карт. displayOnly үед захиалах товчгүй, зөвхөн харуулна.
export const Product = ({ data, displayOnly = false }) => {
  const { id, productName, productType, price, description, productImage } = data;
  const { addToCart, cartItems } = useContext(ShopContext);
  const count = displayOnly ? 0 : cartItems[id] || 0;
  const label = count > 0 ? `Захиалах (${count})` : "Захиалах";

  return (
    <Card component="article" sx={{ height: "100%", minWidth: 0, display: "flex", flexDirection: "column" }}>
      <FoodImage src={productImage} alt={productName} sx={{ aspectRatio: "4 / 3" }} />
      <Box sx={{ p: 2.5, flexGrow: 1, display: "flex", flexDirection: "column", overflowWrap: "anywhere" }}>
        <Typography variant="h6" component="h3">{productName}</Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Орц: {description}</Typography>
        )}
        <Box sx={{ mt: "auto", pt: 2, display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between", alignItems: "baseline" }}>
          <Typography sx={{ fontWeight: 600 }}>Үнэ: {price}</Typography>
          <Typography variant="body2" color="text.secondary">{productType}</Typography>
        </Box>
        {!displayOnly && (
          <Button
            variant="contained" color="secondary" fullWidth sx={{ mt: 2 }}
            aria-label={`${label}, ${productName}`} onClick={() => addToCart(id)}
          >
            {label}
          </Button>
        )}
      </Box>
    </Card>
  );
};
