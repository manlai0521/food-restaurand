import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import Page from "../../ui/Page";

function Visitor() {
  return (
    <Page title="Тавтай морил" intro="Цэснээс хоолоо сонгоод сагсандаа нэмээрэй.">
      <Button component={RouterLink} to="/" variant="contained" size="large">Хоолны цэс үзэх</Button>
    </Page>
  );
}

export default Visitor;
