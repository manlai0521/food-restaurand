import validateLogin from "./loginvalidation";

export default function validateSignup(values) {
  const errors = validateLogin(values);
  if (!values.name.trim()) errors.name = "Нэрээ оруулна уу.";
  return errors;
}
