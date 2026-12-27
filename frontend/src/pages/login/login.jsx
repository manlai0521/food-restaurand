import React, { useState } from "react";
import { Link as RouterLink, Navigate, useLocation } from "react-router-dom";
import { Alert, Button, IconButton, InputAdornment, Stack, TextField } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAuth } from "../../context/auth-context";
import Page from "../../ui/Page";
import validate from "./loginvalidation";

// Бүртгүүлэх хуудас мөн ашиглана.
export function PasswordField(props) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label="Нууц үг" name="password" type={visible ? "text" : "password"}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end" aria-label={visible ? "Нууц үг нуух" : "Нууц үг харуулах"}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
      {...props}
    />
  );
}

export const Login = () => {
  const { user, login, expired } = useAuth();
  const { state } = useLocation();
  const [values, setValues] = useState({ email: "", password: "" });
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
    const firstInvalid = ["email", "password"].find((name) => found[name]);
    setErrors(found);
    setFailure("");
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus();
      return;
    }
    setSaving(true);
    try {
      await login(values);
    } catch (err) {
      setFailure(err.response?.data?.message || "Нэвтэрч чадсангүй. Холболтоо шалгаад дахин оролдоно уу.");
      setSaving(false);
    }
  };

  // Нэвтэрсэн бол очих гэж байсан хуудас руу нь, эсвэл эрхэд нь тохирох нүүр рүү.
  if (user) return <Navigate to={state?.from || (user.role === "admin" ? "/adminb" : "/")} replace />;

  return (
    <Page title="Нэвтрэх" maxWidth="xs">
      <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
        <TextField
          label="Имэйл" name="email" type="email" autoComplete="email"
          value={values.email} onChange={handleInput}
          error={Boolean(errors.email)} helperText={errors.email}
        />
        <PasswordField
          autoComplete="current-password" value={values.password} onChange={handleInput}
          error={Boolean(errors.password)} helperText={errors.password}
        />
        {state?.registered && !failure && <Alert severity="success">Хаяг үүслээ. Одоо нэвтэрнэ үү.</Alert>}
        {expired && !failure && <Alert severity="info">Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.</Alert>}
        {failure && <Alert severity="error">{failure}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={saving}>
          {saving ? "Нэвтэрч байна…" : "Нэвтрэх"}
        </Button>
        <Button component={RouterLink} to="/signup" color="secondary">Шинэ хаяг үүсгэх</Button>
      </Stack>
    </Page>
  );
};
