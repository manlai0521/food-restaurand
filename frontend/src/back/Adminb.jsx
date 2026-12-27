import React, { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useOutletContext } from "react-router-dom";
import { Alert, Box, Button, Card, Skeleton, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { getOrders, getStats } from "../api";
import { dateTime, money, place } from "../format";
import Page from "../ui/Page";
import { Figure, figuresSx } from "./Piechart";

const SHOWN = 5;

// Админы нүүр: өнөөдрийн байдал, хүлээгдэж байгаа захиалга.
export function Adminb() {
  const { waiting } = useOutletContext();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [stats, orders] = await Promise.all([getStats(), getOrders()]);
      setData({ stats, orders: orders.filter((order) => order.status === "new") });
      setFailed(false);
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  }, []);
  // Шинэ захиалга ирэх, дуусах бүрд дахин ачаална
  useEffect(() => { load(); }, [load, waiting]);

  return (
    <Page
      title="Админ тойм"
      action={<Button component={RouterLink} to="/create" variant="contained" startIcon={<AddIcon />} sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}>Хоол нэмэх</Button>}
    >
      {failed && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
          Мэдээллийг ачаалж чадсангүй. Холболтоо шалгана уу.
        </Alert>
      )}
      {!data && !failed && <Skeleton role="status" aria-label="Ачаалж байна" variant="rounded" height={240} />}
      {data && (
        <>
          <Box sx={{ ...figuresSx, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" } }}>
            <Figure label="Дуусаагүй" value={data.orders.length} />
            <Figure label="Өнөөдрийн захиалга" value={data.stats.today.orders} />
            <Figure label="Өнөөдрийн дүн" value={money(data.stats.today.revenue)} />
          </Box>
          <Stack direction="row" sx={{ mt: 5, mb: 1.5, justifyContent: "space-between", alignItems: "center", gap: 2 }}>
            <Typography variant="h3" component="h2">Дуусаагүй захиалга</Typography>
            <Button component={RouterLink} to="/orders" color="secondary">Бүгдийг харах</Button>
          </Stack>
          {data.orders.length === 0 && <Typography color="text.secondary">Дуусаагүй захиалга алга.</Typography>}
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5 }}>
            {data.orders.slice(0, SHOWN).map((order) => (
              <Card key={order.id} component="li" sx={{ p: 2, display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between", overflowWrap: "anywhere" }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>№{order.id}, {order.customerName}</Typography>
                  {place(order) && <Typography variant="body2">{place(order)}</Typography>}
                  <Typography variant="body2" color="text.secondary">
                    {order.items.map((item) => `${item.count} × ${item.name}`).join(", ")}
                  </Typography>
                </Box>
                <Box sx={{ whiteSpace: "nowrap" }}>
                  <Typography sx={{ fontWeight: 600 }}>{money(order.total)}</Typography>
                  <Typography variant="body2" color="text.secondary">{dateTime(order.createdAt)}</Typography>
                </Box>
              </Card>
            ))}
          </Box>
        </>
      )}
    </Page>
  );
}
