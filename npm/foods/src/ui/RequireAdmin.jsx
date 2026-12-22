import React from "react";
import { Link as RouterLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useAuth } from "../context/auth-context";
import Page from "./Page";

// Админ хуудсуудын хаалга.
export default function RequireAdmin() {
  const { status, user, refresh } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <Page>
        <Box role="status" aria-label="Ачаалж байна" sx={{ display: "grid", placeItems: "center", py: 10 }}>
          <CircularProgress color="secondary" />
        </Box>
      </Page>
    );
  }
  if (status === "error") {
    return (
      <Page>
        <Alert severity="error" action={<Button color="inherit" onClick={refresh}>Дахин оролдох</Button>}>
          Сервертэй холбогдсонгүй. Холболтоо шалгаад дахин оролдоно уу.
        </Alert>
      </Page>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== "admin") {
    return (
      <Page title="Зөвхөн админд нээлттэй" intro="Энэ хуудсыг үзэхийн тулд админ бүртгэлээр нэвтэрнэ үү.">
        <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
      </Page>
    );
  }
  return <Outlet />;
}
