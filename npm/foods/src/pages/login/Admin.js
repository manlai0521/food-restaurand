import React, { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Stack } from "@mui/material";
import { useAuth } from "../../context/auth-context";
import Page from "../../ui/Page";

function Admin() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleLogout = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await logout(); // гармагц нэвтрэх хуудас руу шилжинэ
    } catch (err) {
      console.error(err);
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Page title="Админ хуудас" intro="Цэсийн хоолыг нэмж, засаж, устгана.">
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <Button component={RouterLink} to="/form" variant="contained">Хоол удирдах</Button>
        <Button component={RouterLink} to="/" variant="outlined" color="secondary">Хоолны цэс</Button>
        <Button onClick={handleLogout} disabled={busy} color="inherit">
          {busy ? "Гарч байна…" : "Гарах"}
        </Button>
      </Stack>
      {failed && (
        <Alert severity="error" sx={{ mt: 3 }}>
          Гарч чадсангүй. Холболтоо шалгаад дахин оролдоно уу.
        </Alert>
      )}
    </Page>
  );
}

export default Admin;
