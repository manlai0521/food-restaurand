import validateLogin from "./loginvalidation";

// npm/server/auth.js дахь checkPassword-той ижил дүрэм.
const PASSWORD_PATTERN = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,128}$/;
export const PASSWORD_HINT = "8-аас дээш тэмдэгт. Том, жижиг латин үсэг, тоо тус бүр оруулна.";

export default function validateSignup(values) {
  const errors = validateLogin(values);
  if (!values.name.trim()) errors.name = "Нэрээ оруулна уу.";
  if (!errors.password && !PASSWORD_PATTERN.test(values.password)) {
    errors.password = "Нууц үг 8-аас дээш тэмдэгттэй, том, жижиг латин үсэг, тоо тус бүр агуулсан байх ёстой.";
  }
  return errors;
}
