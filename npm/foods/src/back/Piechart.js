import React, { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Card, Skeleton, Stack, Typography } from "@mui/material";
import { getStats } from "../api";
import { money } from "../format";
import Page from "../ui/Page";

const Figure = ({ label, value }) => (
  <Card sx={{ p: { xs: 2, sm: 2.5 }, overflowWrap: "anywhere" }}>
    <Typography color="text.secondary">{label}</Typography>
    <Typography variant="h3" component="p" sx={{ mt: 0.5, fontVariantNumeric: "lining-nums" }}>{value}</Typography>
  </Card>
);

export default function Piechart() {
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setStats(await getStats());
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const most = stats?.top[0]?.count;
  return (
    <Page title="Анализ" intro="Цуцалсан захиалгыг тооцоогүй. Төлбөр орсныг сайт шалгадаггүй.">
      {failed && (
        <Alert severity="error" action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
          Тоон мэдээллийг ачаалж чадсангүй.
        </Alert>
      )}
      {!stats && !failed && <Skeleton role="status" aria-label="Ачаалж байна" variant="rounded" height={240} />}
      {stats && (
        <>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
            <Figure label="Өнөөдрийн захиалга" value={stats.today.orders} />
            <Figure label="Өнөөдрийн дүн" value={money(stats.today.revenue)} />
            <Figure label="Нийт захиалга" value={stats.all.orders} />
            <Figure label="Нийт дүн" value={money(stats.all.revenue)} />
          </Box>
          <Typography variant="h3" component="h2" sx={{ mt: 5, mb: 2 }}>Хамгийн их захиалсан хоол</Typography>
          {stats.top.length === 0 && (
            <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
              <Typography color="text.secondary">Захиалга ирмэгц энд харагдана.</Typography>
              <Button component={RouterLink} to="/orders" variant="outlined" color="secondary">Захиалгууд руу очих</Button>
            </Stack>
          )}
          <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2 }}>
            {stats.top.map((food) => (
              <li key={food.name}>
                <Stack direction="row" spacing={2} sx={{ justifyContent: "space-between", overflowWrap: "anywhere" }}>
                  <span>{food.name}</span>
                  <Box component="span" sx={{ whiteSpace: "nowrap" }}>{food.count} ширхэг, {money(food.revenue)}</Box>
                </Stack>
                <Box aria-hidden sx={{ mt: 0.75, height: 10, borderRadius: 1, bgcolor: "secondary.main", width: `${(food.count / most) * 100}%` }} />
              </li>
            ))}
          </Box>
        </>
      )}
    </Page>
  );
}
