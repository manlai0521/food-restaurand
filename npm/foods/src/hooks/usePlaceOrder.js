import { useContext, useState } from "react";
import { ShopContext } from "../context/shop-context";

// Төлбөрийн хуудсуудын нийтлэг илгээлт. Амжилтгүй бол сагс хэвээр үлдэнэ.
export default function usePlaceOrder(payment) {
  const { placeOrder } = useContext(ShopContext);
  const [state, setState] = useState({ saving: false, failure: "", order: null });

  const send = async (details, kind = payment) => {
    setState({ saving: true, failure: "", order: null });
    try {
      setState({ saving: false, failure: "", order: await placeOrder(kind, details) });
    } catch (err) {
      console.error(err);
      const reason = err.response?.data?.message || "Холболтоо шалгаад дахин оролдоно уу.";
      // 409: цэс, үнэ өөрчлөгдсөн тул сагс нь ч шинэчлэгдсэн
      const cart = err.response?.status === 409 ? "" : ", сагс хэвээр байна";
      setState({ saving: false, failure: `Захиалга илгээгдсэнгүй${cart}. ${reason}`, order: null });
    }
  };

  return { ...state, send };
}
