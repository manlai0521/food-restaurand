import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { money } from "../format";
import Page from "./Page";

export default function OrderDone({ order, children }) {
  return (
    <Page title="Захиалга илгээгдлээ" maxWidth="sm">
      <Stack spacing={3} sx={{ alignItems: "flex-start" }}>
        <Typography variant="h3" component="p">Захиалгын дугаар: {order.id}</Typography>
        <Typography>Нийт дүн: {money(order.total)}</Typography>
        <Alert severity="info">{children}</Alert>
        <Button component={RouterLink} to="/" variant="contained">Цэс рүү буцах</Button>
      </Stack>
    </Page>
  );
}
