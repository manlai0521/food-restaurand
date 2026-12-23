import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import Page from "./Page";

export default function NotFound() {
  return (
    <Page title="Хуудас олдсонгүй" intro="Хаяг буруу бичигдсэн эсвэл хуудас устсан байж магадгүй.">
      <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
    </Page>
  );
}
