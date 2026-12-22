import React, { useContext } from "react";
import { Box } from "@mui/material";
import { ShopContext } from "../context/shop-context";
import { EmptyCart } from "../pages/cart/cart-item";
import Page from "../ui/Page";
import qrCode from "../assets/products/khanbank.png";

function Qpay() {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const empty = getTotalCartCount() === 0;

  return (
    <Page title="Qpay" intro={empty ? undefined : `Нийт төлбөр: ${getTotalCartAmount()}`} maxWidth="sm">
      {empty ? <EmptyCart /> : (
        <Box sx={{ bgcolor: "common.white", p: 3, borderRadius: 5, width: "100%", maxWidth: 328 }}>
          <Box component="img" src={qrCode} alt="Qpay QR код" sx={{ display: "block", width: "100%", imageRendering: "pixelated" }} />
        </Box>
      )}
    </Page>
  );
}

export default Qpay;
