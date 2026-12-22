import React, { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Button, Stack, TextField } from "@mui/material";
import { signup } from "../../api";
import Page from "../../ui/Page";
import { PasswordField } from "./login";
import validate, { PASSWORD_HINT } from "./signupvalidation";

function Signup() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");

  const handleInput = ({ target }) => {
    setValues((prev) => ({ ...prev, [target.name]: target.value }));
    setErrors((prev) => ({ ...prev, [target.name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validate(values);
    const firstInvalid = ["name", "email", "password"].find((name) => found[name]);
    setErrors(found);
    setFailure("");
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    setSaving(true);
    try {
      await signup({ ...values, name: values.name.trim() });
      navigate("/login", { state: { registered: true } });
    } catch (err) {
      setFailure(err.response?.data?.message || "Хаяг үүсгэж чадсангүй. Холболтоо шалгаад дахин оролдоно уу.");
      setSaving(false);
    }
  };

  return (
    <Page title="Шинэ хаяг үүсгэх" maxWidth="xs">
      <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
        <TextField
          label="Нэр" name="name" autoComplete="name" disabled={saving}
          value={values.name} onChange={handleInput}
          error={Boolean(errors.name)} helperText={errors.name}
        />
        <TextField
          label="Имэйл" name="email" type="email" autoComplete="email" disabled={saving}
          value={values.email} onChange={handleInput}
          error={Boolean(errors.email)} helperText={errors.email}
        />
        <PasswordField
          autoComplete="new-password" disabled={saving}
          value={values.password} onChange={handleInput}
          error={Boolean(errors.password)} helperText={errors.password || PASSWORD_HINT}
        />
        {failure && <Alert severity="error">{failure}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={saving}>
          {saving ? "Үүсгэж байна…" : "Хаяг үүсгэх"}
        </Button>
        <Button component={RouterLink} to="/login" color="secondary">Нэвтрэх хуудас руу очих</Button>
      </Stack>
    </Page>
  );
}

export default Signup;
