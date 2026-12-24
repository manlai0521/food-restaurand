import React, { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Button, Stack, TextField } from "@mui/material";
import { setupAdmin } from "../../api";
import Page from "../../ui/Page";
import { PasswordField } from "./login";
import validate, { PASSWORD_HINT } from "./signupvalidation";

// Онлайн сайтын эзэн Vercel дээр өөрөө тохируулсан кодоороо эхний админаа үүсгэнэ.
function Setup() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ code: "", name: "", email: "", password: "" });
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
    if (!values.code.trim()) found.code = "Тохируулах кодоо оруулна уу.";
    const firstInvalid = ["code", "name", "email", "password"].find((name) => found[name]);
    setErrors(found);
    setFailure("");
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    setSaving(true);
    try {
      await setupAdmin({ ...values, code: values.code.trim(), name: values.name.trim() });
      navigate("/login", { state: { registered: true } });
    } catch (err) {
      setFailure(err.response?.data?.message || "Админ үүсгэж чадсангүй. Холболтоо шалгаад дахин оролдоно уу.");
      setSaving(false);
    }
  };

  return (
    <Page title="Эхний админ үүсгэх" intro="Vercel дээр ADMIN_SETUP_CODE нэрээр хадгалсан кодоо бичнэ. Код нэг л удаа ажиллана." maxWidth="xs">
      <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
        <PasswordField
          label="Тохируулах код" name="code" autoComplete="off" disabled={saving}
          value={values.code} onChange={handleInput}
          error={Boolean(errors.code)} helperText={errors.code}
        />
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
          {saving ? "Үүсгэж байна…" : "Админ үүсгэх"}
        </Button>
        <Button component={RouterLink} to="/login" color="secondary">Нэвтрэх хуудас руу очих</Button>
      </Stack>
    </Page>
  );
}

export default Setup;
