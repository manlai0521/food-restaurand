import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Card, Checkbox, Chip, FormControlLabel, Link, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useOutletContext } from "react-router-dom";
import { getOrders, updateOrder } from "../api";
import { dateTime, money, place } from "../format";
import Page from "../ui/Page";

const REFRESH_MS = 15000;
const STATUS = {
  new: { label: "Шинэ", color: "primary" },
  accepted: { label: "Бэлтгэж байна", color: "info" },
  done: { label: "Дууссан", color: "secondary" },
  cancelled: { label: "Цуцалсан", color: "default" },
};
const PAYMENT = { qpay: "Qpay", card: "Карт (туршилт)", cash: "Бэлнээр" };
const ALL = "all";

const digits = (text) => text.replace(/\D/g, "");
// Дугаар, нэр, утас, хоолны нэрээр хайна
function matches(order, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const number = digits(text);
  return [order.customerName, order.note, order.tableName || "", ...order.items.map((item) => item.name)].some((value) => value.toLowerCase().includes(text))
    || String(order.id) === text.replace(/^№/, "")
    || (number.length >= 4 && digits(order.phone).includes(number));
}

function Order({ order, onChange }) {
  const [busy, setBusy] = useState(false);
  const { label, color } = STATUS[order.status === "new" && order.accepted ? "accepted" : order.status];
  const change = async (next) => {
    setBusy(true);
    await onChange(order.id, next);
    setBusy(false);
  };
  const button = (next, text, props) => (
    <Button disabled={busy} onClick={() => change(next)} aria-label={`${text}: захиалга ${order.id}`} {...props}>{text}</Button>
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
      {place(order) && <Typography sx={{ fontWeight: 600 }}>{place(order)}</Typography>}
      {order.note && <Typography color="text.secondary">Тэмдэглэл: {order.note}</Typography>}
      <Box component="ul" sx={{ listStyle: "none", p: 0, my: 2, borderTop: 1, borderColor: "divider" }}>
        {order.items.map((item, index) => (
          <Stack key={index} component="li" direction="row" spacing={2} sx={{ py: 1, borderBottom: 1, borderColor: "divider", justifyContent: "space-between" }}>
            <span><b>{item.count} ×</b> {item.name}</span>
            <Box component="span" sx={{ whiteSpace: "nowrap" }}>{money(item.count * item.price)}</Box>
          </Stack>
        ))}
      </Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Typography sx={{ fontWeight: 600 }}>Нийт: {money(order.total)}</Typography>
        <Typography variant="body2" color="text.secondary">{PAYMENT[order.payment]}</Typography>
      </Stack>
      <FormControlLabel
        label={order.paid ? (order.testPaid ? "Төлбөр орсон (туршилт)" : "Төлбөр орсон") : order.payment === "cash" ? "Бэлнээр авах" : "Төлбөр шалгаагүй"} sx={{ mt: 0.5 }}
        control={(
          <Checkbox
            color="secondary" checked={Boolean(order.paid)} disabled={busy} onChange={(event) => change({ paid: event.target.checked })}
            slotProps={{ input: { "aria-label": `Төлбөр орсон: захиалга ${order.id}` } }}
          />
        )}
      />
      <Stack direction="row" spacing={1} sx={{ mt: "auto", pt: 1.5 }}>
        {order.status === "new" ? (
          <>
            {button(...(order.accepted ? [{ status: "done" }, "Дууссан"] : [{ accepted: true }, "Хүлээн авах"]), { variant: "contained", color: "secondary" })}
            {button({ status: "cancelled" }, "Цуцлах", { color: "error" })}
          </>
        ) : button({ status: "new" }, "Буцааж нээх", { color: "inherit", variant: "outlined" })}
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

  const handleChange = async (id, change) => {
    try {
      await updateOrder(id, change);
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
            <ToggleButton value="new" sx={{ px: 2.5 }}>Дуусаагүй ({waiting})</ToggleButton>
            <ToggleButton value={ALL} sx={{ px: 2.5 }}>Бүгд</ToggleButton>
          </ToggleButtonGroup>
          <TextField
            size="small" type="search" label="Захиалга хайх" placeholder="Дугаар, нэр, утас, хоол" autoComplete="off"
            value={search} onChange={(event) => setSearch(event.target.value)} sx={{ maxWidth: { sm: 360 } }}
          />
          </Stack>
          {visible.length === 0 && (
            <Typography color="text.secondary">{search.trim() ? "Хайлтад тохирох захиалга алга." : shown === ALL ? "Одоогоор захиалга ирээгүй байна." : "Дуусаагүй захиалга алга."}</Typography>
          )}
          <Box
            component="ul" aria-label="Захиалгын жагсаалт"
            sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}
          >
            {visible.map((order) => <Order key={order.id} order={order} onChange={handleChange} />)}
          </Box>
        </>
      )}
    </Page>
  );
}
