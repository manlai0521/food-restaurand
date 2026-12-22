import React, { useState } from "react";
import emailjs from "@emailjs/browser";
import { Alert, Button, Stack, TextField } from "@mui/material";
import Page from "../ui/Page";

export default function Feedback() {
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [formKey, setFormKey] = useState(0);

  const sendEmail = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus("sending");
    try {
      await emailjs.sendForm("service_94ohtb5", "template_84s83wd", form, "5puzLHPn6bMSYQmQ4");
      setFormKey((key) => key + 1); // маягтыг хоосноор дахин үүсгэнэ
      setStatus("sent");
    } catch (error) {
      console.error(error);
      setStatus("error");
    }
  };

  const sending = status === "sending";

  return (
    <Page title="Санал хүсэлт" maxWidth="sm">
      {/* Талбарын name-үүдийг EmailJS загвар ашигладаг тул өөрчилж болохгүй. */}
      <Stack key={formKey} component="form" onSubmit={sendEmail} spacing={2.5}>
        <TextField id="feedback-name" name="user_name" label="Нэр" autoComplete="name" required />
        <TextField id="feedback-email" name="user_email" type="email" label="Имэйл" autoComplete="email" required />
        <TextField id="feedback-subject" name="subject" label="Гарчиг" required />
        <TextField id="feedback-message" name="message" label="Санал хүсэлт" multiline minRows={6} required />
        <Button type="submit" variant="contained" size="large" disabled={sending} sx={{ alignSelf: { sm: "flex-start" } }}>
          {sending ? "Илгээж байна…" : "Илгээх"}
        </Button>
      </Stack>
      {status === "sent" && <Alert severity="success" sx={{ mt: 3 }}>Таны санал илгээгдлээ</Alert>}
      {status === "error" && (
        <Alert severity="error" sx={{ mt: 3 }}>
          Санал илгээгдсэнгүй. Интернэт холболтоо шалгаад дахин илгээнэ үү.
        </Alert>
      )}
    </Page>
  );
}
