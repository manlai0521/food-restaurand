import React, { useState } from "react";
import emailjs from "@emailjs/browser";
import { Alert, Button, Stack, TextField } from "@mui/material";
import { sendFeedback } from "../api";
import Page from "../ui/Page";

export default function Feedback() {
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [failure, setFailure] = useState("");
  const [formKey, setFormKey] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const email = Object.fromEntries(new FormData(e.currentTarget));
    setStatus("sending");
    try {
      await sendFeedback({ name: email.user_name, email: email.user_email, subject: email.subject, message: email.message });
      // Имэйл мэдэгдэл нэмэлт: очоогүй ч санал админ хуудсанд хадгалагдсан байгаа.
      emailjs.send("service_94ohtb5", "template_84s83wd", email, "5puzLHPn6bMSYQmQ4").catch((err) => console.warn("Имэйл илгээгдсэнгүй", err));
      setFormKey((key) => key + 1); // маягтыг хоосноор дахин үүсгэнэ
      setStatus("sent");
    } catch (error) {
      console.error(error);
      setFailure(error.response?.data?.message || "Интернэт холболтоо шалгаад дахин илгээнэ үү.");
      setStatus("error");
    }
  };

  const sending = status === "sending";

  return (
    <Page title="Санал хүсэлт" maxWidth="sm">
      {/* Талбарын name-үүдийг EmailJS загвар ашигладаг тул өөрчилж болохгүй. */}
      <Stack key={formKey} component="form" onSubmit={handleSubmit} spacing={2.5}>
        <TextField id="feedback-name" name="user_name" label="Нэр" autoComplete="name" required slotProps={{ htmlInput: { maxLength: 100 } }} />
        <TextField id="feedback-email" name="user_email" type="email" label="Имэйл" autoComplete="email" required />
        <TextField id="feedback-subject" name="subject" label="Гарчиг" required slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField id="feedback-message" name="message" label="Санал хүсэлт" multiline minRows={6} required slotProps={{ htmlInput: { maxLength: 5000 } }} />
        <Button type="submit" variant="contained" size="large" disabled={sending} sx={{ alignSelf: { sm: "flex-start" } }}>
          {sending ? "Илгээж байна…" : "Илгээх"}
        </Button>
      </Stack>
      {status === "sent" && <Alert severity="success" sx={{ mt: 3 }}>Таны санал илгээгдлээ</Alert>}
      {status === "error" && (
        <Alert severity="error" sx={{ mt: 3 }}>
          Санал илгээгдсэнгүй. {failure}
        </Alert>
      )}
    </Page>
  );
}
