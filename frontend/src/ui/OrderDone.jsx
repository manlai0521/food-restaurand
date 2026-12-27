import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { money } from "../format";
import Page from "./Page";
import PlateMessage, { TextPlate } from "./PlateMessage";

export default function OrderDone({ order, title = "Захиалга илгээгдлээ", severity = "info", children }) {
  return (
    <Page title={title} maxWidth="md">
      <PlateMessage plate={<TextPlate caption="Захиалга" label={`Захиалгын дугаар: ${order.id}`}>{order.id}</TextPlate>}>
        <Typography variant="h3" component="p">Нийт дүн: {money(order.total)}</Typography>
        <Alert severity={severity}>{children}</Alert>
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5 }}>
          <Button component={RouterLink} to="/my-orders" variant="contained">Төлөвийг харах</Button>
          <Button component={RouterLink} to="/" variant="outlined" color="secondary">Цэс рүү буцах</Button>
        </Stack>
      </PlateMessage>
    </Page>
  );
}
