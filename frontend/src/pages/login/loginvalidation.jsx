const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Зөвхөн алдаатай талбаруудын мессежийг буцаана. Хоосон объект = алдаагүй.
export default function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "Имэйл хаягаа оруулна уу.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Имэйл хаягаа name@example.com хэлбэрээр бичнэ үү.";
  if (!password) errors.password = "Нууц үгээ оруулна уу.";
  return errors;
}
