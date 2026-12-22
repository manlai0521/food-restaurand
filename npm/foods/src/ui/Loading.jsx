import React from "react";
import { Box, CircularProgress } from "@mui/material";
import Page from "./Page";

export default function Loading() {
  return (
    <Page>
      <Box role="status" aria-label="Ачаалж байна" sx={{ display: "grid", placeItems: "center", py: 10 }}>
        <CircularProgress color="secondary" />
      </Box>
    </Page>
  );
}
