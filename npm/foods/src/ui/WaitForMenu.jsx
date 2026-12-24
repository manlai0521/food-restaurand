import React, { useContext, useState } from "react";
import { Outlet } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import { ShopContext } from "../context/shop-context";
import Loading from "./Loading";
import Page from "./Page";

function RetryMenu({ children, ...props }) {
  const { loadMenu } = useContext(ShopContext);
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    await loadMenu();
    setBusy(false);
  };
  return (
    <Alert severity="warning" {...props} action={<Button color="inherit" onClick={retry} disabled={busy}>Дахин оролдох</Button>}>
      {children}
    </Alert>
  );
}

// Цэс ачаалагдаагүй үед зочин жишээ үнийг бодит гэж бодохоос сэргийлнэ.
export function SampleMenuNotice() {
  const { menuFailed } = useContext(ShopContext);
  return menuFailed ? <RetryMenu square>Цэсийг ачаалж чадсангүй. Жишээ цэс, үнэ харагдаж байна.</RetryMenu> : null;
}

// Сагс, төлбөрийн хуудсууд: цэс ирэхээс өмнө хуучин үнэ, хоосон сагс харуулахгүй.
// realPrices: бодит үнэгүйгээр захиалга, төлбөрийн QR нээхгүй.
export default function WaitForMenu({ realPrices = false }) {
  const { menuLoading, menuFailed } = useContext(ShopContext);
  if (menuLoading) return <Loading />;
  if (!menuFailed) return <Outlet />;
  if (!realPrices) return <><SampleMenuNotice /><Outlet /></>;
  return (
    <Page title="Захиалга түр боломжгүй">
      <RetryMenu>Цэсийг ачаалж чадсангүй тул одоогийн үнэ харагдахгүй байна. Төлбөр битгий шилжүүлээрэй.</RetryMenu>
    </Page>
  );
}
