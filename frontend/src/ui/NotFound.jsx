import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button, Typography } from "@mui/material";
import Page from "./Page";
import PlateMessage, { TextPlate } from "./PlateMessage";

export default function NotFound() {
  return (
    <Page title="Хуудас олдсонгүй" maxWidth="md">
      <PlateMessage plate={<TextPlate>404</TextPlate>}>
        <Typography color="text.secondary" sx={{ maxWidth: "40ch" }}>Хаяг буруу бичигдсэн эсвэл хуудас устсан байж магадгүй.</Typography>
        <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
      </PlateMessage>
    </Page>
  );
}
