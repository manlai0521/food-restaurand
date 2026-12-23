import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Шинэ хуудас дээрээсээ эхэлнэ. «Буцах» товчоор ирвэл хөтөч өмнөх байрлалыг нь өөрөө сэргээнэ.
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  useEffect(() => {
    if (how !== "POP") document.documentElement.scrollTop = 0;
  }, [pathname, how]);
  return null;
}
