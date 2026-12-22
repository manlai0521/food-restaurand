import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { getSession } from "../../api";
import Page from "../../ui/Page";
import Admin from "./Admin";
import Visitor from "./visitor";

function Home() {
  const navigate = useNavigate();
  const [role, setRole] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = await getSession();
      if (data?.valid) setRole(data.role);
      else navigate("/login", { replace: true });
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  }, [navigate]);

  useEffect(() => { load(); }, [load]);

  if (role === "admin") return <Admin />;
  if (role) return <Visitor />;

  return (
    <Page>
      {failed ? (
        <Alert severity="error" action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
          Сервертэй холбогдсонгүй. Холболтоо шалгаад дахин оролдоно уу.
        </Alert>
      ) : (
        <Box sx={{ display: "grid", placeItems: "center", py: 10 }}>
          <CircularProgress color="secondary" aria-label="Ачаалж байна" />
        </Box>
      )}
    </Page>
  );
}

export default Home;
