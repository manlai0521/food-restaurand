import React, { useContext } from "react";
import { Navigate } from "react-router-dom";
import { API_URL, ONLINE_URL } from "../api";
import { ShopContext } from "../context/shop-context";
import { money } from "../format";
import usePlaceOrder from "../hooks/usePlaceOrder";
import { EmptyCart } from "../pages/cart/cart-item";
import { NeedsContact } from "../pages/option";
import OrderDone from "../ui/OrderDone";
import Page from "../ui/Page";
import CreditCardUi from "./CreditCardUi";

function Card() {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const { order, saving, failure, send } = usePlaceOrder("card");

  if (API_URL === ONLINE_URL) return <Navigate to="/option" replace />;
  if (order) return <OrderDone order={order}>Туршилтын хуудас тул картаас төлбөр аваагүй.</OrderDone>;

  const empty = getTotalCartCount() === 0;
  return (
    <NeedsContact>
      <Page title="Кредит карт" intro={empty ? undefined : `Нийт төлбөр: ${money(getTotalCartAmount())}`} maxWidth="md">
        {empty ? <EmptyCart failure={failure} /> : <CreditCardUi onConfirm={() => send()} saving={saving} failure={failure} />}
      </Page>
    </NeedsContact>
  );
}

export default Card;
