import React, { useContext } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Card, CardActionArea, Typography } from "@mui/material";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { ShopContext } from "../context/shop-context";
import Page from "../ui/Page";
import { EmptyCart } from "./cart/cart-item";

const CHOICES = [
  { to: "/qpay", label: "Qpay", hint: "QR код уншуулах", Icon: QrCode2Icon },
  { to: "/card", label: "Карт", hint: "Картын мэдээлэл оруулах", Icon: CreditCardIcon },
];

export const Option = () => {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const empty = getTotalCartCount() === 0;

  return (
    <Page
      title="Төлбөрийн төрлөө сонгоно уу?"
      intro={empty ? undefined : `Нийт төлбөр: ${getTotalCartAmount()}`}
      maxWidth="md"
    >
      {empty ? <EmptyCart /> : (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          {CHOICES.map(({ to, label, hint, Icon }) => (
            <Card key={to} sx={{ border: 1, borderColor: "divider" }}>
              <CardActionArea component={RouterLink} to={to} sx={{ p: { xs: 3, md: 5 }, height: "100%" }}>
                <Icon color="secondary" sx={{ fontSize: 56, mb: 2 }} />
                <Typography variant="h3" component="h2">{label}</Typography>
                <Typography color="text.secondary" sx={{ mt: 1 }}>{hint}</Typography>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      )}
    </Page>
  );
};
