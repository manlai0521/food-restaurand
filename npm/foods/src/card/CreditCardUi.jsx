import React, { useState } from "react";
import Cards from "react-credit-cards-2";
import "react-credit-cards-2/dist/es/styles-compiled.css";
import { Alert, Box, Button, Stack, TextField } from "@mui/material";

const EMPTY = { number: "", name: "", expiry: "", cvc: "" };
const digits = (text) => text.replace(/\D/g, "");

const format = {
  number: (text) => digits(text).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "),
  name: (text) => text,
  expiry: (text) => {
    let value = digits(text);
    if (value.length === 6) value = value.slice(0, 2) + value.slice(4); // MM/YYYY гэж автоматаар бөглөсөн үед
    return value.slice(0, 4).replace(/^(\d{2})(?=\d)/, "$1/");
  },
  cvc: (text) => digits(text).slice(0, 4),
};

const passesLuhn = (number) =>
  [...number].reverse().reduce((sum, char, index) => {
    const doubled = Number(char) * (index % 2 ? 2 : 1);
    return sum + (doubled > 9 ? doubled - 9 : doubled);
  }, 0) % 10 === 0;

const isValidExpiry = (expiry) => {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  // Карт тухайн сарынхаа эцэс хүртэл хүчинтэй.
  return Boolean(match) && new Date(2000 + Number(match[2]), Number(match[1]), 1) > new Date();
};

function validate({ number, name, expiry, cvc }) {
  const errors = {};
  const plainNumber = digits(number);
  if (plainNumber.length < 13 || !passesLuhn(plainNumber)) errors.number = "Картын дугаар буруу байна";
  if (!name.trim()) errors.name = "Картын нэрийг оруулна уу";
  if (!isValidExpiry(expiry)) errors.expiry = "Хүчинтэй хугацааг MM/YY хэлбэрээр оруулна уу";
  if (cvc.length < 3) errors.cvc = "CVC 3-4 оронтой байна";
  return errors;
}

// Картын мэдээлэл зөвхөн энэ хуудасны санах ойд байна: хадгалахгүй, илгээхгүй.
function CreditCardUi({ onConfirm, saving, failure }) {
  const [values, setValues] = useState(EMPTY);
  const [focused, setFocused] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validate(values) : {};

  const handleSubmit = (e) => {
    e.preventDefault();
    const [firstInvalid] = Object.keys(validate(values));
    if (firstInvalid) {
      setSubmitted(true);
      e.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    onConfirm();
  };

  const field = (name, label, htmlInput) => (
    <TextField
      id={`card-${name}`}
      name={name}
      label={label}
      value={values[name]}
      onChange={(e) => {
        const value = format[name](e.target.value);
        setValues((prev) => ({ ...prev, [name]: value }));
      }}
      onFocus={() => setFocused(name)}
      error={Boolean(errors[name])}
      helperText={errors[name]}
      required
      slotProps={{ htmlInput }}
    />
  );

  return (
    <Stack spacing={4}>
      <Alert severity="info">
        Туршилтын хуудас: картын мэдээлэл хаашаа ч илгээгдэхгүй, төлбөр авахгүй. Жинхэнэ картын дугаар бүү оруулаарай.
      </Alert>
      <Box
        sx={{
          display: "grid",
          gap: { xs: 4, md: 6 },
          alignItems: "start",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "290px minmax(0, 1fr)" },
        }}
      >
        <Cards
          number={values.number}
          name={values.name}
          expiry={values.expiry}
          cvc={values.cvc}
          focused={focused}
          locale={{ valid: "Хүчинтэй" }}
          placeholders={{ name: "Картын нэр" }}
        />
        <Stack component="form" noValidate onSubmit={handleSubmit} spacing={2.5}>
          {field("number", "Картын дугаар", { inputMode: "numeric", autoComplete: "cc-number" })}
          {field("name", "Картын нэр", { autoComplete: "cc-name" })}
          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            {field("expiry", "Дуусах хугацаа (MM/YY)", { inputMode: "numeric", autoComplete: "cc-exp" })}
            {field("cvc", "CVC", { inputMode: "numeric", autoComplete: "cc-csc" })}
          </Box>
          {failure && <Alert severity="error">{failure}</Alert>}
          <Button type="submit" variant="contained" size="large" disabled={saving}>
            {saving ? "Илгээж байна…" : "Зөвшөөрөх"}
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}

export default CreditCardUi;
