import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Alert, Box, Button, Card, Chip, Link, Skeleton, Stack, Typography } from "@mui/material";
import { getFeedback, setFeedbackSeen } from "../api";
import { dateTime } from "../format";
import Page from "../ui/Page";

// Зочдын санал хүсэлт
export default function Messages() {
  const { unseen, refreshWaiting } = useOutletContext();
  const [messages, setMessages] = useState(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setMessages(await getFeedback());
      setFailure("");
    } catch (err) {
      console.error(err);
      setFailure("Санал хүсэлтийг ачаалж чадсангүй. Холболтоо шалгана уу.");
    }
  }, []);
  useEffect(() => { load(); }, [load, unseen]);

  const mark = async ({ id, seen }) => {
    setBusy(id);
    try {
      await setFeedbackSeen(id, !seen);
      await Promise.all([load(), refreshWaiting()]);
    } catch (err) {
      console.error(err);
      setFailure("Тэмдэглэж чадсангүй. Дахин оролдоно уу.");
    }
    setBusy(null);
  };

  return (
    <Page title="Санал хүсэлт" intro="Зочдын сайтаас илгээсэн санал." maxWidth="md">
      {failure && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>{failure}</Alert>
      )}
      {!messages && !failure && <Skeleton role="status" aria-label="Ачаалж байна" variant="rounded" height={160} />}
      {messages?.length === 0 && <Typography color="text.secondary">Одоогоор санал ирээгүй байна.</Typography>}
      <Box component="ul" aria-label="Санал хүсэлт" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2 }}>
        {(messages || []).map((message) => (
          <Card key={message.id} component="li" sx={{ p: 2.5, overflowWrap: "anywhere" }}>
            <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
              <Typography variant="h6" component="h2">{message.subject}</Typography>
              {!message.seen && <Chip size="small" label="Шинэ" color="primary" />}
              <Typography variant="body2" color="text.secondary" sx={{ ml: "auto" }}>{dateTime(message.createdAt)}</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {message.name}, <Link href={`mailto:${encodeURIComponent(message.email).replace("%40", "@")}`}>{message.email}</Link>
            </Typography>
            <Typography sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}>{message.message}</Typography>
            <Button
              color={message.seen ? "inherit" : "secondary"} variant="outlined" sx={{ mt: 2 }} disabled={busy === message.id}
              aria-label={`${message.seen ? "Уншаагүй болгох" : "Уншсан"}: ${message.subject}`} onClick={() => mark(message)}
            >
              {message.seen ? "Уншаагүй болгох" : "Уншсан"}
            </Button>
          </Card>
        ))}
      </Box>
    </Page>
  );
}
