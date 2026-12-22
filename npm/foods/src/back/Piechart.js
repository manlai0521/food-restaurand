import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import Page from "../ui/Page";

export default function Piechart() {
  return (
    <Page title="Анализ" intro="Анализ хараахан бэлэн болоогүй байна.">
      <Button component={RouterLink} to="/form" variant="outlined" color="secondary">Хоолны жагсаалт руу очих</Button>
    </Page>
  );
}
