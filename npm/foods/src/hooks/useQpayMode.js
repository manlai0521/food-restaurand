import { useEffect, useRef, useState } from "react";
import { getQpayMode } from "../api";

export const isQpayOn = (mode) => mode === "test" || mode === "live";

// mode: undefined (хараахан мэдэгдээгүй), "off" (тогтмол QR, ажилтан шалгана), "test" | "live" (QPay-ийн нэхэмжлэх).
// known(): хариу ирэхийг хүлээнэ.
export default function useQpayMode() {
  const [mode, setMode] = useState();
  const request = useRef();
  useEffect(() => {
    let current = true;
    request.current = getQpayMode().catch((err) => { console.error(err); return "off"; });
    request.current.then((next) => { if (current) setMode(next); });
    return () => { current = false; };
  }, []);
  return { mode, known: () => request.current };
}
