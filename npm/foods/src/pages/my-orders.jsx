import React, { useCallback, useContext, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Card, Chip, Skeleton, Stack, Typography } from "@mui/material";
import { trackOrder } from "../api";
import { ShopContext } from "../context/shop-context";
import useQpayMode, { isQpayOn } from "../hooks/useQpayMode";
import { dateTime, money, place } from "../format";
import Page from "../ui/Page";
import PlateMessage from "../ui/PlateMessage";

const REFRESH_MS = 15000;
const STATUS = {
  new: { label: "Илгээгдсэн", color: "default", step: 1 },
  accepted: { label: "Бэлтгэж байна", color: "primary", step: 2 },
  done: { label: "Бэлэн болсон", color: "success", step: 3 },
  cancelled: { label: "Цуцлагдсан", color: "default" },
};

// Илгээгдсэн, бэлтгэж байна, бэлэн болсон гэсэн гурван шат. Нэрийг нь дээрх тэмдэглэгээ хэлдэг.
const Progress = ({ step }) => (
  <Box aria-hidden sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0.75, mt: 2 }}>
    {[1, 2, 3].map((part) => <Box key={part} sx={{ height: 6, borderRadius: "3px", bgcolor: part <= step ? "secondary.main" : "divider" }} />)}
  </Box>
);

function PayLink({ id }) {
  const { mode } = useQpayMode();
  return isQpayOn(mode) && (
    <Button component={RouterLink} to={`/pay/${id}`} variant="contained" sx={{ mt: 1.5 }} aria-label={`QPay-ээр төлөх: захиалга ${id}`}>QPay-ээр төлөх</Button>
  );
}

export default function MyOrders() {
  const { myOrders } = useContext(ShopContext);
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const results = await Promise.allSettled(myOrders.map(({ key }) => trackOrder(key)));
    // 404: захиалга серверт байхгүй болсон. Бусад алдаанд хуучин төлөвийг хэвээр үлдээнэ.
    const broken = results.some(({ status, reason }) => status === "rejected" && reason?.response?.status !== 404);
    setFailed(broken);
    if (!broken) setOrders(results.filter(({ status }) => status === "fulfilled").map(({ value }) => value));
  }, [myOrders]);

  const settled = orders && !failed && orders.every((order) => order.status !== "new");
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (settled) return undefined;
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, settled]);

  return (
    <Page title="Миний захиалга" intro="Энэ хөтчөөс илгээсэн захиалгууд. Төлөв нь өөрөө шинэчлэгдэнэ." maxWidth="sm">
      {failed && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
          Төлөвийг шинэчилж чадсангүй. Холболтоо шалгана уу.
        </Alert>
      )}
      {!orders && !failed && <Skeleton role="status" aria-label="Ачаалж байна" variant="rounded" height={160} />}
      {orders?.length === 0 && (
        <PlateMessage>
          <Typography variant="h3" component="p">Одоогоор захиалга алга.</Typography>
          <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
        </PlateMessage>
      )}
      <Box component="ul" aria-label="Миний захиалга" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2 }}>
        {(orders || []).map((order) => {
          const { label, color, step } = STATUS[order.status === "new" && order.accepted ? "accepted" : order.status];
          return (
          <Card key={order.id} component="li" sx={{ p: 2.5, overflowWrap: "anywhere" }}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
              <Typography variant="h3" component="h2">№{order.id}</Typography>
              <Chip label={label} color={color} />
              <Typography variant="body2" color="text.secondary" sx={{ ml: "auto" }}>{dateTime(order.createdAt)}</Typography>
            </Stack>
            {step && <Progress step={step} />}
            <Typography color="text.secondary" sx={{ mt: 1.5 }}>
              {order.items.map((item) => `${item.count} × ${item.name}`).join(", ")}
            </Typography>
            {place(order) && <Typography color="text.secondary">{place(order)}</Typography>}
            <Typography sx={{ mt: 1, fontWeight: 600 }}>Нийт: {money(order.total)}{order.paid ? (order.testPaid ? ", төлөгдсөн (туршилт)" : ", төлөгдсөн") : order.payment === "cash" && order.status !== "cancelled" ? ", бэлнээр төлнө" : ""}</Typography>
            {order.payment === "qpay" && !order.paid && order.status !== "cancelled" && <PayLink id={order.id} />}
          </Card>
          );
        })}
      </Box>
    </Page>
  );
}
