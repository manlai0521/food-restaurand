import React, { useCallback, useContext, useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { checkQpayPaid, getQpayInvoice, trackOrder } from "../api";
import { ShopContext } from "../context/shop-context";
import { money } from "../format";
import OrderDone from "../ui/OrderDone";
import Page from "../ui/Page";

const REFRESH_MS = 4000;
const TEST = "Туршилтын төлбөр: жинхэнэ мөнгө шилжихгүй.";
const reason = (err) => err.response?.data?.message || "Холболтоо шалгаад дахин оролдоно уу.";

// QPay-ийн нэхэмжлэх. Захиалга аль хэдийн илгээгдсэн тул энэ хуудсыг хаагаад дараа нь буцаж ирж болно.
export default function Pay() {
  const { id } = useParams();
  const { myOrders } = useContext(ShopContext);
  const key = myOrders.find((order) => String(order.id) === id)?.key;
  const [order, setOrder] = useState(null);
  const [invoice, setInvoice] = useState(null); // { paid, qrImage, banks, test }
  const [failure, setFailure] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!key) return;
    setFailure("");
    try {
      setOrder(await trackOrder(key));
      setInvoice(await getQpayInvoice(key));
    } catch (err) {
      console.error(err);
      setFailure(reason(err));
    }
  }, [key]);
  useEffect(() => { load(); }, [load]);

  const paid = Boolean(order?.paid || invoice?.paid);
  const waiting = Boolean(invoice) && !paid;
  // Өөрийн серверээс л асууна: төлбөр ормогц QPay серверт мэдэгддэг. Банкны аппаас буцаж ирмэгц шууд шинэчилнэ.
  useEffect(() => {
    if (!waiting) return undefined;
    const refresh = () => { if (!document.hidden) trackOrder(key).then(setOrder).catch((err) => console.error(err)); };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [waiting, key]);

  const check = async () => {
    setBusy(true);
    setNote("");
    try {
      if (await checkQpayPaid(key)) setOrder(await trackOrder(key));
      else setNote("Төлбөр хараахан ороогүй байна. Төлсөн бол хэдэн секунд хүлээгээд дахин шалгана уу.");
    } catch (err) {
      console.error(err);
      setNote(reason(err));
    }
    setBusy(false);
  };

  if (!key) {
    return (
      <Page title="Захиалга олдсонгүй" intro="Төлбөрийн хуудас зөвхөн захиалга илгээсэн хөтөч дээр нээгдэнэ." maxWidth="sm">
        <Button component={RouterLink} to="/my-orders" variant="contained">Миний захиалга</Button>
      </Page>
    );
  }
  if (paid && order) {
    return <OrderDone order={order} title="Төлбөр төлөгдлөө" severity="success">{order.testPaid ? TEST : "Захиалгыг тань гал тогоонд дамжууллаа."}</OrderDone>;
  }

  const qr = invoice && `data:image/png;base64,${invoice.qrImage}`;
  return (
    <Page title="QPay-ээр төлөх" intro={order ? `Захиалга №${order.id}, нийт төлбөр: ${money(order.total)}` : undefined} maxWidth="sm">
      <Stack spacing={3} sx={{ alignItems: "stretch" }}>
        {failure && (
          <Alert severity="error" action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
            Захиалга илгээгдсэн, гэхдээ төлбөрийн QR гарсангүй. {failure}
          </Alert>
        )}
        {!invoice && !failure && <Skeleton role="status" aria-label="QR код бэлдэж байна" variant="rounded" height={328} sx={{ maxWidth: 328, borderRadius: "20px" }} />}
        {invoice && (
          <>
            {invoice.test && <Alert severity="warning">{TEST}</Alert>}
            {invoice.banks.length > 0 && (
              // Утсан дээр өөрийнхөө дэлгэцийг уншуулж чадахгүй тул банкны аппаа шууд нээнэ
              <Box sx={{ display: { md: "none" } }}>
                <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>Банкны аппаа сонгоно уу</Typography>
                <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                  {invoice.banks.map(({ name, logo, link }) => (
                    <li key={link}>
                      <Button
                        href={link} variant="outlined" color="inherit" fullWidth
                        sx={{ justifyContent: "flex-start", gap: 1.25, px: 1.5, minHeight: 56, borderRadius: "10px", borderColor: "divider", textAlign: "left", lineHeight: 1.25 }}
                      >
                        {logo && <Box component="img" src={logo} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} sx={{ width: 32, height: 32, borderRadius: "8px", flexShrink: 0 }} />}
                        <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{name}</Box>
                      </Button>
                    </li>
                  ))}
                </Box>
              </Box>
            )}
            <Box>
              <Typography sx={{ mb: 1.5 }}>Банкны аппынхаа QR уншигчаар уншуулна уу.</Typography>
              <Box sx={{ bgcolor: "common.white", border: 1, borderColor: "divider", p: 2.5, borderRadius: "20px", maxWidth: 328 }}>
                <Box component="img" src={qr} alt="QPay QR код" sx={{ display: "block", width: "100%", aspectRatio: "1" }} />
              </Box>
              <Button component="a" href={qr} download={`qpay-${id}.png`} color="secondary" startIcon={<DownloadIcon />} sx={{ mt: 1 }}>QR зургийг хадгалах</Button>
            </Box>
            <Typography color="text.secondary">Төлбөр ормогц энэ хуудас өөрөө шинэчлэгдэнэ.</Typography>
            {note && <Alert severity="info">{note}</Alert>}
          </>
        )}
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5 }}>
          {invoice && <Button variant="contained" size="large" onClick={check} disabled={busy}>{busy ? "Шалгаж байна…" : "Төлбөр шалгах"}</Button>}
          <Button component={RouterLink} to="/my-orders" variant="outlined" color="secondary" size="large">Миний захиалга</Button>
        </Stack>
      </Stack>
    </Page>
  );
}
