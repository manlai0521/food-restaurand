import React, { useContext, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Stack } from "@mui/material";
import { ShopContext } from "../context/shop-context";
import { EmptyCart } from "../pages/cart/cart-item";
import Page from "../ui/Page";
import CreditCardUi from "./CreditCardUi";

function Card() {
  const { checkout, getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const [confirmed, setConfirmed] = useState(false);

  const confirm = () => {
    checkout();
    setConfirmed(true);
  };

  if (confirmed) {
    return (
      <Page title="Захиалга баталгаажлаа" maxWidth="sm">
        <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
          <Alert severity="success">Туршилтын хуудас тул төлбөр аваагүй.</Alert>
          <Button component={RouterLink} to="/" variant="contained">Цэс рүү буцах</Button>
        </Stack>
      </Page>
    );
  }

  const empty = getTotalCartCount() === 0;
  return (
    <Page title="Кредит карт" intro={empty ? undefined : `Нийт төлбөр: ${getTotalCartAmount()}`} maxWidth="md">
      {empty ? <EmptyCart /> : <CreditCardUi onConfirm={confirm} />}
    </Page>
  );
}

export default Card;
