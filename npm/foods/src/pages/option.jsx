import React, { useContext, useState } from "react";
import { Link as RouterLink, Navigate, useNavigate } from "react-router-dom";
import {
  Box, Button, Card, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, TextField, Typography,
} from "@mui/material";
import { useAuth } from "../context/auth-context";
import { ShopContext } from "../context/shop-context";
import { money } from "../format";
import Page from "../ui/Page";
import { EmptyCart } from "./cart/cart-item";

const CHOICES = [
  { value: "qpay", label: "Qpay", hint: "QR код уншуулах" },
  { value: "card", label: "Карт", hint: "Туршилтын хуудас, төлбөр авахгүй" },
];
// npm/server/app.js дахь parseOrder-той ижил дүрэм.
const PHONE = /^\+?[\d\s-]{8,20}$/;

function validate({ name, phone }) {
  const errors = {};
  if (!name.trim()) errors.name = "Нэрээ оруулна уу.";
  if (!PHONE.test(phone.trim())) errors.phone = "Утасны дугаараа 8 оронтой оруулна уу.";
  return errors;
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
  const [values, setValues] = useState(contact || { name: user?.name || "", phone: "", note: "" });
  const [payment, setPayment] = useState("qpay");
  const [errors, setErrors] = useState({});
  const empty = getTotalCartCount() === 0;

  const handleInput = ({ target }) => {
    setValues((prev) => ({ ...prev, [target.name]: target.value }));
    setErrors((prev) => ({ ...prev, [target.name]: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validate(values);
    const firstInvalid = ["name", "phone"].find((name) => found[name]);
    setErrors(found);
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    setContact({ name: values.name.trim(), phone: values.phone.trim(), note: values.note.trim() });
    navigate(`/${payment}`);
  };

  return (
    <Page
      title="Захиалга баталгаажуулах"
      maxWidth="sm"
    >
      {empty ? <EmptyCart /> : (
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
            helperText="Заавал биш. Жишээ нь ширээний дугаар, хаяг."
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <FormControl>
            <FormLabel id="payment-label" color="secondary" sx={{ mb: 1.5 }}>Төлбөрийн төрөл</FormLabel>
            <RadioGroup
              aria-labelledby="payment-label" value={payment} onChange={(event) => setPayment(event.target.value)}
              sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}
            >
              {CHOICES.map(({ value, label, hint }) => (
                <FormControlLabel
                  key={value} value={value} control={<Radio color="secondary" />}
                  label={(
                    <Box>
                      <Typography component="span" sx={{ display: "block", fontWeight: 600 }}>{label}</Typography>
                      <Typography component="span" variant="body2" color="text.secondary">{hint}</Typography>
                    </Box>
                  )}
                  sx={{
                    m: 0, p: 1.5, border: 1, borderRadius: 3, bgcolor: "background.paper",
                    borderColor: payment === value ? "secondary.main" : "divider",
                  }}
                />
              ))}
            </RadioGroup>
          </FormControl>
          <Button type="submit" variant="contained" size="large">Үргэлжлүүлэх</Button>
        </Stack>
      )}
    </Page>
  );
};
