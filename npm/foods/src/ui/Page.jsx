import React, { useEffect } from "react";
import { Box, Container, Stack, Typography } from "@mui/material";

// Бүх дэд хуудасны нийтлэг хүрээ: гарчиг, тайлбар, баруун талын үйлдэл.
export default function Page({ title, tabTitle = title, intro, action, maxWidth = "lg", children }) {
  // Хөтчийн табны нэр
  useEffect(() => {
    document.title = tabTitle ? `${tabTitle} | Хоол` : "Хоол";
    return () => { document.title = "Хоол"; };
  }, [tabTitle]);

  return (
    <Container component="main" maxWidth={maxWidth} sx={{ py: { xs: 4, md: 7 } }}>
      {title && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{ mb: 4, justifyContent: "space-between", alignItems: { sm: "flex-end" } }}
        >
          <Box>
            <Typography variant="h2" component="h1">{title}</Typography>
            {intro && <Typography color="text.secondary" sx={{ mt: 1, maxWidth: "60ch" }}>{intro}</Typography>}
          </Box>
          {action}
        </Stack>
      )}
      {children}
    </Container>
  );
}
