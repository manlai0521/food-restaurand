import React, { useContext, useState } from "react";
import { Link as RouterLink, Navigate, useNavigate } from "react-router-dom";
import {
  Alert, Box, Button, Card, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, TextField, Typography,
} from "@mui/material";
import { API_URL, ONLINE_URL } from "../api";
import { useAuth } from "../context/auth-context";
import { ShopContext } from "../context/shop-context";
import { money } from "../format";
import usePlaceOrder from "../hooks/usePlaceOrder";
import useQpayMode, { isQpayOn } from "../hooks/useQpayMode";
import Loading from "../ui/Loading";
import OrderDone from "../ui/OrderDone";
import Page from "../ui/Page";
import { EmptyCart } from "./cart/cart-item";

const PLACES = [
  { value: "pickup", label: "Очиж авах", hint: "Бэлэн болохоор нь авна" },
  { value: "table", label: "Ширээнд", hint: "Ресторанд сууж байгаа" },
];
// Картын хуудас туршилтынх: онлайнд хүн жинхэнэ картаа бичихээс сэргийлж харуулахгүй
const CHOICES = [
  { value: "qpay", label: "QPay", hint: "QR код уншуулах" },
  { value: "cash", label: "Бэлнээр", hint: "Хоолоо авахдаа төлнө" },
  { value: "card", label: "Карт", hint: "Туршилтын хуудас, төлбөр авахгүй" },
];
// backend/app.js дахь parseOrder-той ижил дүрэм.
const PHONE = /^\+?[\d\s-]{8,20}$/;
const isPhone = (text) => PHONE.test(text) && text.replace(/\D/g, "").length >= 8;

function validate({ name, phone, table }, place) {
  const errors = {};
  if (!name.trim()) errors.name = "Нэрээ оруулна уу.";
  if (!isPhone(phone.trim())) errors.phone = "Утасны дугаараа 8 оронтой оруулна уу.";
  if (place === "table" && !table.trim()) errors.table = "Ширээний дугаараа оруулна уу.";
  return errors;
}

function Choices({ id, label, choices, value, onChange }) {
  return (
    <FormControl>
      <FormLabel id={id} color="secondary" sx={{ mb: 1.5 }}>{label}</FormLabel>
      <RadioGroup
        aria-labelledby={id} value={value} onChange={(event) => onChange(event.target.value)}
        sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}
      >
        {choices.map((choice) => (
          <FormControlLabel
            key={choice.value} value={choice.value} control={<Radio color="secondary" />}
            label={(
              <Box>
                <Typography component="span" sx={{ display: "block", fontWeight: 600 }}>{choice.label}</Typography>
                <Typography component="span" variant="body2" color="text.secondary">{choice.hint}</Typography>
              </Box>
            )}
            sx={{
              m: 0, p: 1.5, border: 1, borderRadius: "10px", bgcolor: "background.paper",
              borderColor: value === choice.value ? "secondary.main" : "divider",
            }}
          />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

// Захиалагчийн мэдээлэлгүйгээр төлбөрийн хуудас руу шууд орохыг хаана.
export function NeedsContact({ children }) {
  const { contact, getTotalCartCount } = useContext(ShopContext);
  return contact || getTotalCartCount() === 0 ? children : <Navigate to="/option" replace />;
}

export const Option = () => {
  const { getTotalCartAmount, getTotalCartCount, cartProducts, cartItems, contact, setContact } = useContext(ShopContext);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState(contact || { name: user?.name || "", phone: "", note: "", table: "" });
  const [place, setPlace] = useState(values.table ? "table" : "pickup");
  const { order, saving, failure, send } = usePlaceOrder("cash");
  const [picked, setPicked] = useState("");
  const [errors, setErrors] = useState({});
  const { mode: qpayMode } = useQpayMode();
  // QPay холбогдоогүй бол зочин төлж чадахгүй тул сонголтод гаргахгүй
  const qpayOn = isQpayOn(qpayMode);
  const choices = CHOICES.filter(({ value }) => (value !== "qpay" || qpayOn) && (value !== "card" || API_URL !== ONLINE_URL));
  const payment = picked || (qpayOn ? "qpay" : "cash");
  const sendsNow = payment !== "card";
  const empty = getTotalCartCount() === 0;

  const handleInput = ({ target }) => {
    setValues((prev) => ({ ...prev, [target.name]: target.value }));
    setErrors((prev) => ({ ...prev, [target.name]: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validate(values, place);
    const firstInvalid = ["table", "name", "phone"].find((name) => found[name]);
    setErrors(found);
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    const details = {
      name: values.name.trim(), phone: values.phone.trim(), note: values.note.trim(),
      table: place === "table" ? values.table.trim() : "",
    };
    setContact(details);
    if (sendsNow) send(details, payment); // QPay-ийн нэхэмжлэх захиалгын дугаартай тул эхлээд илгээнэ
    else navigate(`/${payment}`);
  };

  if (order && payment === "qpay") return <Navigate to={`/pay/${order.id}`} replace />;
  if (order) return <OrderDone order={order}>Төлбөрөө хоолоо авахдаа бэлнээр төлнө.</OrderDone>;
  if (!qpayMode) return <Loading />;

  return (
    <Page
      title="Захиалга баталгаажуулах"
      maxWidth="sm"
    >
      {empty ? <EmptyCart failure={failure} /> : (
        <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
          <Card sx={{ p: 2.5 }}>
            <Box component="ul" aria-label="Захиалж байгаа хоол" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75 }}>
              {cartProducts.map(({ id, productName, price }) => (
                <Stack key={id} component="li" direction="row" spacing={2} sx={{ justifyContent: "space-between", overflowWrap: "anywhere" }}>
                  <span>{cartItems[id]} × {productName}</span>
                  <Box component="span" sx={{ whiteSpace: "nowrap" }}>{money(cartItems[id] * price)}</Box>
                </Stack>
              ))}
            </Box>
            <Stack direction="row" sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: "divider", justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ fontWeight: 600 }}>Нийт төлбөр: {money(getTotalCartAmount())}</Typography>
              <Button component={RouterLink} to="/cart" color="secondary" size="small">Өөрчлөх</Button>
            </Stack>
          </Card>
          <Choices id="place-label" label="Хоолоо хаана авах вэ?" choices={PLACES} value={place} onChange={setPlace} />
          {place === "table" && (
            <TextField
              label="Ширээний дугаар" name="table" value={values.table} onChange={handleInput}
              error={Boolean(errors.table)} helperText={errors.table} slotProps={{ htmlInput: { maxLength: 20 } }}
            />
          )}
          <TextField
            label="Нэр" name="name" autoComplete="name" value={values.name} onChange={handleInput}
            error={Boolean(errors.name)} helperText={errors.name} slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Утасны дугаар" name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={handleInput}
            error={Boolean(errors.phone)} helperText={errors.phone || "Захиалгын талаар холбогдоход хэрэглэнэ."}
            slotProps={{ htmlInput: { maxLength: 20 } }}
          />
          <TextField
            label="Тэмдэглэл" name="note" multiline minRows={2} value={values.note} onChange={handleInput}
            helperText="Заавал биш. Жишээ нь сонгиногүй, 13 цагт авна."
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Choices id="payment-label" label="Төлбөрийн төрөл" choices={choices} value={payment} onChange={setPicked} />
          {failure && <Alert severity="error">{failure}</Alert>}
          <Button type="submit" variant="contained" size="large" disabled={saving}>
            {!sendsNow ? "Үргэлжлүүлэх" : saving ? "Илгээж байна…" : payment === "qpay" ? "Захиалаад төлөх" : "Захиалга илгээх"}
          </Button>
        </Stack>
      )}
    </Page>
  );
};
