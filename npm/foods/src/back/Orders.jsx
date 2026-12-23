import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Card, Chip, Link, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useOutletContext } from "react-router-dom";
import { getOrders, setOrderStatus } from "../api";
import { dateTime, money } from "../format";
import Page from "../ui/Page";

const REFRESH_MS = 15000;
const STATUS = {
  new: { label: "Шинэ", color: "primary" },
  done: { label: "Дууссан", color: "secondary" },
  cancelled: { label: "Цуцалсан", color: "default" },
};
const PAYMENT = { qpay: "Qpay", card: "Карт (туршилт)" };
const ALL = "all";

const digits = (text) => text.replace(/\D/g, "");
// Дугаар, нэр, утас, хоолны нэрээр хайна
function matches(order, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const number = digits(text);
  return [order.customerName, order.note, ...order.items.map((item) => item.name)].some((value) => value.toLowerCase().includes(text))
    || String(order.id) === text.replace(/^№/, "")
    || (number.length >= 4 && digits(order.phone).includes(number));
}

function Order({ order, onStatus }) {
  const [busy, setBusy] = useState(false);
  const { label, color } = STATUS[order.status];
  const change = async (status) => {
    setBusy(true);
    await onStatus(order.id, status);
    setBusy(false);
  };
  const button = (status, text, props) => (
    <Button disabled={busy} onClick={() => change(status)} aria-label={`${text}: захиалга ${order.id}`} {...props}>{text}</Button>
  );

  return (
    <Card component="li" sx={{ p: 2.5, display: "flex", flexDirection: "column", overflowWrap: "anywhere" }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
        <Typography variant="h3" component="h2">№{order.id}</Typography>
        <Chip size="small" label={label} color={color} />
        <Typography variant="body2" color="text.secondary" sx={{ ml: "auto !important" }}>{dateTime(order.createdAt)}</Typography>
      </Stack>
      <Typography sx={{ mt: 1.5 }}>
        {order.customerName}, <Link href={`tel:${order.phone.replace(/[^\d+]/g, "")}`}>{order.phone}</Link>
      </Typography>
      {order.note && <Typography color="text.secondary">Тэмдэглэл: {order.note}</Typography>}
      <Box component="ul" sx={{ listStyle: "none", p: 0, my: 2, borderTop: 1, borderColor: "divider" }}>
        {order.items.map((item) => (
          <Stack key={item.name + item.price} component="li" direction="row" spacing={2} sx={{ py: 1, borderBottom: 1, borderColor: "divider", justifyContent: "space-between" }}>
            <span><b>{item.count} ×</b> {item.name}</span>
            <Box component="span" sx={{ whiteSpace: "nowrap" }}>{money(item.count * item.price)}</Box>
          </Stack>
        ))}
      </Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Typography sx={{ fontWeight: 600 }}>Нийт: {money(order.total)}</Typography>
        <Typography variant="body2" color="text.secondary">{PAYMENT[order.payment]}, төлбөрийг шалгаагүй</Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mt: "auto", pt: 2 }}>
        {order.status === "new" ? (
          <>
            {button("done", "Дууссан", { variant: "contained", color: "secondary" })}
            {button("cancelled", "Цуцлах", { color: "error" })}
          </>
        ) : button("new", "Шинэ болгож буцаах", { color: "inherit", variant: "outlined" })}
      </Stack>
    </Card>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [failure, setFailure] = useState("");
  const [shown, setShown] = useState("new");
  const [search, setSearch] = useState("");
  const { refreshWaiting } = useOutletContext();

  const load = useCallback(async () => {
    try {
      setOrders(await getOrders());
      setFailure("");
    } catch (err) {
      console.error(err);
      setFailure(err.response?.data?.message || "Захиалгыг шинэчилж чадсангүй. Холболтоо шалгана уу.");
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const handleStatus = async (id, status) => {
    try {
      await setOrderStatus(id, status);
    } catch (err) {
      console.error(err);
      setFailure(err.response?.data?.message || "Төлөвийг сольж чадсангүй. Дахин оролдоно уу.");
      return;
    }
    await Promise.all([load(), refreshWaiting()]);
  };

  const waiting = (orders || []).filter((order) => order.status === "new").length;
  const visible = (orders || []).filter((order) => (shown === ALL || order.status === shown) && matches(order, search));

  return (
    <Page title="Захиалгууд" intro="Шинэ захиалга 15 секунд тутам өөрөө гарч ирнэ.">
      {failure && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>{failure}</Alert>
      )}
      {!orders && !failure && <Skeleton role="status" aria-label="Ачаалж байна" variant="rounded" height={240} />}
      {orders && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3, alignItems: { sm: "center" } }}>
          <ToggleButtonGroup
            exclusive value={shown} aria-label="Захиалгын төлөв" sx={{ flexShrink: 0 }}
            onChange={(event, next) => { if (next) setShown(next); }}
          >
            <ToggleButton value="new" sx={{ px: 2.5 }}>Шинэ ({waiting})</ToggleButton>
            <ToggleButton value={ALL} sx={{ px: 2.5 }}>Бүгд</ToggleButton>
          </ToggleButtonGroup>
          <TextField
            size="small" type="search" label="Захиалга хайх" placeholder="Дугаар, нэр, утас, хоол" autoComplete="off"
            value={search} onChange={(event) => setSearch(event.target.value)} sx={{ maxWidth: { sm: 360 } }}
          />
          </Stack>
          {visible.length === 0 && (
            <Typography color="text.secondary">{search.trim() ? "Хайлтад тохирох захиалга алга." : shown === ALL ? "Одоогоор захиалга ирээгүй байна." : "Шинэ захиалга алга."}</Typography>
          )}
          <Box
            component="ul" aria-label="Захиалгын жагсаалт"
            sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}
          >
            {visible.map((order) => <Order key={order.id} order={order} onStatus={handleStatus} />)}
          </Box>
        </>
      )}
    </Page>
  );
}
