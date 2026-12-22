const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])[a-zA-Z0-9]{8,}$/;

export const PASSWORD_HINT = "8-аас дээш тэмдэгт. Зөвхөн латин үсэг, тоо ашиглаж, том үсэг, жижиг үсэг, тоо тус бүр оруулна.";

// Зөвхөн алдаатай талбаруудын мессежийг буцаана. Хоосон объект = алдаагүй.
export default function validateLogin({ email, password }) {
  const errors = {};
  if (!email) errors.email = "Имэйл хаягаа оруулна уу.";
  else if (!EMAIL_PATTERN.test(email)) errors.email = "Имэйл хаягаа name@example.com хэлбэрээр бичнэ үү.";

  if (!password) errors.password = "Нууц үгээ оруулна уу.";
  else if (!PASSWORD_PATTERN.test(password)) {
    errors.password = "Нууц үг 8-аас дээш тэмдэгттэй, зөвхөн латин үсэг, тооноос бүрдэж, том үсэг, жижиг үсэг, тоо тус бүр агуулсан байх ёстой.";
  }
  return errors;
}
