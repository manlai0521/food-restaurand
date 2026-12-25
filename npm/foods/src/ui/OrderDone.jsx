import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { money } from "../format";
import Page from "./Page";

export default function OrderDone({ order, title = "Захиалга илгээгдлээ", severity = "info", children }) {
  return (
    <Page title={title} maxWidth="sm">
      <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
        <Typography variant="h3" component="p">Захиалгын дугаар: {order.id}</Typography>
        <Typography>Нийт дүн: {money(order.total)}</Typography>
        <Alert severity={severity}>{children}</Alert>
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5 }}>
          <Button component={RouterLink} to="/my-orders" variant="contained">Төлөвийг харах</Button>
          <Button component={RouterLink} to="/" variant="outlined" color="secondary">Цэс рүү буцах</Button>
        </Stack>
      </Stack>
    </Page>
  );
}
