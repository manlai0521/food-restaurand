import { useCallback, useEffect, useState } from "react";
import { getFoods } from "../api";

// Серверийн хоолны жагсаалт. status: "loading" | "ready" | "error"
export default function useFoods() {
  const [state, setState] = useState({ status: "loading", foods: [] });

  const reload = useCallback(async () => {
    try {
      setState({ status: "ready", foods: await getFoods() });
    } catch (err) {
      console.error(err);
      setState({ status: "error", foods: [] });
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { ...state, reload };
}
