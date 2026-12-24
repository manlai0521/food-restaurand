import React from "react";
import { Link as RouterLink, Outlet } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import { API_URL } from "../api";
import Page from "./Page";

// Сервергүй онлайн хувилбар: цэс, сагс л ажиллана.
export function PreviewNotice() {
  return API_URL ? null : (
    <Alert severity="info" square sx={{ justifyContent: "center" }}>
      Үзүүлэх хувилбар. Цэсийг үзэж болно, захиалга хараахан авахгүй.
    </Alert>
  );
}

// Төлбөрийн QR, захиалга, нэвтрэлт: сервергүй бол зочин мэдээллээ хоосон илгээхээс өмнө зогсооно.
export default function NeedsServer() {
  if (API_URL) return <Outlet />;
  return (
    <Page title="Энэ хэсэг хараахан нээгдээгүй" intro="Сайтын онлайн хувилбар одоогоор захиалга, санал, нэвтрэлт авахгүй. Төлбөр битгий шилжүүлээрэй.">
      <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
    </Page>
  );
}
