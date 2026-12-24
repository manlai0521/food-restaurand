import React, { useContext } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { ShopContext } from "../context/shop-context";
import { money } from "../format";
import usePlaceOrder from "../hooks/usePlaceOrder";
import { EmptyCart } from "../pages/cart/cart-item";
import { NeedsContact } from "../pages/option";
import OrderDone from "../ui/OrderDone";
import Page from "../ui/Page";
import qrCode from "../assets/products/khanbank.png";

function Qpay() {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const { order, saving, failure, send } = usePlaceOrder("qpay");

  if (order) return <OrderDone order={order}>Төлбөр орсныг сайт өөрөө шалгадаггүй. Ажилтан шалгана.</OrderDone>;

  const empty = getTotalCartCount() === 0;
  return (
    <NeedsContact>
      <Page title="Qpay" intro={empty ? undefined : `Нийт төлбөр: ${money(getTotalCartAmount())}`} maxWidth="sm">
        {empty ? <EmptyCart failure={failure} /> : (
          <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
            <Box sx={{ bgcolor: "common.white", p: 3, borderRadius: 5, width: "100%", maxWidth: 328 }}>
              <Box component="img" src={qrCode} alt="Qpay QR код" sx={{ display: "block", width: "100%", imageRendering: "pixelated" }} />
            </Box>
            <Button component="a" href={qrCode} download="qpay.png" variant="outlined" color="secondary" startIcon={<DownloadIcon />}>
              QR зургийг хадгалах
            </Button>
            <Typography color="text.secondary">
              Утсаараа захиалж байгаа бол зургийг хадгалаад банкны аппаасаа сонгож уншуулна.
            </Typography>
            {failure && <Alert severity="error">{failure}</Alert>}
            <Button variant="contained" size="large" onClick={() => send()} disabled={saving}>
              {saving ? "Илгээж байна…" : "Захиалга илгээх"}
            </Button>
          </Stack>
        )}
      </Page>
    </NeedsContact>
  );
}

export default Qpay;
