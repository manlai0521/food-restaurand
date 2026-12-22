import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Card, CardActionArea, Typography } from "@mui/material";
import Page from "../ui/Page";

// Холбоосын самбар. links: [{ to, label, note, Icon }]
export default function LinkHub({ title, intro, links, large = false }) {
  return (
    <Page title={title} intro={intro}>
      <Box
        component="nav" aria-label={title}
        sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: large ? "1fr 1fr" : "1fr 1fr 1fr" } }}
      >
        {links.map(({ to, label, note, Icon }) => (
          <Card key={to}>
            <CardActionArea
              component={RouterLink} to={to}
              sx={{
                height: "100%", display: "flex", gap: 2, justifyContent: "flex-start",
                flexDirection: large ? "column" : "row", alignItems: large ? "flex-start" : "center",
                p: large ? { xs: 3, md: 5 } : 3,
              }}
            >
              <Icon color="secondary" fontSize={large ? "large" : "medium"} aria-hidden />
              <Box>
                <Typography variant={large ? "h3" : "h6"} component="span" sx={{ display: "block" }}>{label}</Typography>
                {note && <Typography component="span" color="text.secondary" sx={{ display: "block", mt: 1 }}>{note}</Typography>}
              </Box>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Page>
  );
}
