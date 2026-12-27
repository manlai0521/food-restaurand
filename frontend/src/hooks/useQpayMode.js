import { useEffect, useState } from "react";
import { getQpayMode } from "../api";

export const isQpayOn = (mode) => mode === "test" || mode === "live";

// mode: undefined (хараахан мэдэгдээгүй), "off" (QPay холбогдоогүй, сонголтод гарахгүй), "test" | "live" (QPay-ийн нэхэмжлэх).
export default function useQpayMode() {
  const [mode, setMode] = useState();
  useEffect(() => {
    let current = true;
    getQpayMode()
      .catch((err) => { console.error(err); return "off"; })
      .then((next) => { if (current) setMode(next); });
    return () => { current = false; };
  }, []);
  return { mode };
}
