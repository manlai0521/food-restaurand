import React, { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, IconButton, InputAdornment, Stack, TextField } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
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
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [checked, setChecked] = useState(false);

  const handleInput = ({ target }) => {
    setValues((prev) => ({ ...prev, [target.name]: target.value }));
    setErrors((prev) => ({ ...prev, [target.name]: undefined }));
    setChecked(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validate(values);
    const firstInvalid = ["email", "password"].find((name) => found[name]);
    setErrors(found);
    setChecked(!firstInvalid);
    if (firstInvalid) event.currentTarget.elements.namedItem(firstInvalid).focus();
  };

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
        {checked && <Alert severity="info">Нэвтрэх хэсэг серверт хараахан холбогдоогүй байна.</Alert>}
        <Button type="submit" variant="contained" size="large">Нэвтрэх</Button>
        <Button component={RouterLink} to="/signup" color="secondary">Шинэ хаяг үүсгэх</Button>
      </Stack>
    </Page>
  );
};
