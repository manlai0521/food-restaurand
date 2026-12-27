import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, Outlet, useLocation } from "react-router-dom";
import { Alert, Badge, Box, Button, Container, Snackbar, Tab, Tabs } from "@mui/material";
import { getWaiting } from "../api";

const REFRESH_MS = 15000;
const TABS = [
  { to: "/adminb", label: "Тойм", match: /^\/adminb/ },
  { to: "/orders", label: "Захиалгууд", match: /^\/orders/ },
  { to: "/form", label: "Хоол", match: /^\/(form|create|read|edit)/ },
  { to: "/piechart", label: "Анализ", match: /^\/piechart/ },
  { to: "/messages", label: "Санал", match: /^\/messages/ },
];

// Админ хуудас бүрийн дээд цэс. Шинэ захиалга ирэхэд аль ч хуудсан дээр мэдэгдэнэ.
export default function AdminLayout() {
  const { pathname } = useLocation();
  const [waiting, setWaiting] = useState(0);
  const [unseen, setUnseen] = useState(0); // уншаагүй санал
  const [arrived, setArrived] = useState(false);
  const latest = useRef(null); // хамгийн сүүлд харсан захиалгын дугаар

  const refreshWaiting = useCallback(async () => {
    try {
      const next = await getWaiting();
      if (latest.current !== null && next.latest > latest.current) setArrived(true);
      latest.current = Math.max(latest.current ?? 0, next.latest);
      setWaiting(next.count);
      setUnseen(next.feedback);
    } catch (err) {
      console.error(err); // дараагийн удаа дахин оролдоно
    }
  }, []);

  useEffect(() => {
    refreshWaiting();
    const timer = setInterval(refreshWaiting, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refreshWaiting]);

  const counts = { "/orders": waiting, "/messages": unseen };
  const current = TABS.find(({ match }) => match.test(pathname))?.to ?? false;
  return (
    <>
      <Box sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Container maxWidth="lg" component="nav" aria-label="Админ цэс">
          <Tabs
            value={current} slotProps={{ list: { role: "presentation" } }}
            variant="scrollable" allowScrollButtonsMobile textColor="inherit" indicatorColor="secondary"
          >
            {TABS.map(({ to, label }) => (
              <Tab
                key={to} component={RouterLink} to={to} value={to} role={undefined} aria-selected={undefined}
                aria-current={current === to ? "page" : undefined} sx={{ minHeight: 52, textTransform: "none", px: { xs: 1.5, sm: 2.5 }, ...(counts[to] > 0 && { "&&": { pr: 4 } }) }}
                aria-label={counts[to] > 0 ? `${label}, ${counts[to]} шинэ` : undefined}
                label={to in counts ? <Badge badgeContent={counts[to]} color="primary" sx={{ "& .MuiBadge-badge": { right: -8 } }}>{label}</Badge> : label}
              />
            ))}
          </Tabs>
        </Container>
      </Box>
      <Outlet context={{ waiting, unseen, refreshWaiting }} />
      <Snackbar
        open={arrived && current !== "/orders"} autoHideDuration={12000}
        onClose={(event, reason) => { if (reason !== "clickaway") setArrived(false); }}
      >
        <Alert
          severity="info" variant="filled"
          action={<Button component={RouterLink} to="/orders" color="inherit" size="small" onClick={() => setArrived(false)}>Харах</Button>}
        >
          Шинэ захиалга ирлээ
        </Alert>
      </Snackbar>
    </>
  );
}
