// 12000 → "12,000₮"
export const money = (value) => `${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}₮`;

const two = (number) => String(number).padStart(2, "0");

// Миллисекунд → "12-23 20:05"
export function dateTime(ms) {
  const date = new Date(ms);
  return `${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}
