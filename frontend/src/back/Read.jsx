import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import { foodImageUrl, getFood } from "../api";
import { money } from "../format";
import FoodImage from "../ui/FoodImage";
import Page from "../ui/Page";

const BackButton = () => (
  <Button component={RouterLink} to="/form" variant="outlined" color="secondary">Буцах</Button>
);

// Нэг хоолыг ачаална. Бэлэн болоход children(food), бусад үед төлөвийг нь харуулна. Засах хуудас мөн ашиглана.
export function FoodLoader({ id, title, children }) {
  const latest = useRef(0);
  const [state, setState] = useState({ status: "loading" });

  const load = useCallback(async () => {
    const request = ++latest.current; // хоцорч ирсэн хуучин хариуг алгасна
    let next;
    setState({ status: "loading" });
    try {
      const food = await getFood(id);
      next = food ? { status: "ready", food } : { status: "missing" };
    } catch (err) {
      console.error(err);
      next = { status: err.response?.status === 404 ? "missing" : "error" };
    }
    if (request === latest.current) setState(next);
  }, [id]);

  useEffect(() => {
    load();
    return () => { latest.current += 1; };
  }, [load]);

  if (state.status === "ready") return children(state.food);

  if (state.status === "loading") {
    return (
      <Page title={title}>
        <Box role="status" aria-label="Ачаалж байна">
          <Skeleton variant="rounded" height={320} />
          <Skeleton sx={{ mt: 2, width: "60%" }} />
          <Skeleton sx={{ width: "40%" }} />
        </Box>
      </Page>
    );
  }

  return (
    <Page title={title} action={<BackButton />}>
      {state.status === "missing" ? (
        <Alert severity="info">Ийм хоол олдсонгүй. Устгагдсан байж магадгүй.</Alert>
      ) : (
        <Alert severity="error" action={<Button color="inherit" onClick={load}>Дахин оролдох</Button>}>
          Хоолны мэдээллийг ачаалж чадсангүй. Холболтоо шалгаад дахин оролдоно уу.
        </Alert>
      )}
    </Page>
  );
}

export default function Read() {
  const { id } = useParams();
  return (
    <FoodLoader id={id} title="Хоолны мэдээлэл">
      {(food) => (
        <Page>
          <Box sx={{ display: "grid", gap: { xs: 4, md: 7 }, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, alignItems: "center" }}>
            <FoodImage
              src={foodImageUrl(food.productImage)} alt={food.productName}
              sx={{ aspectRatio: "1 / 1", borderRadius: "14px" }}
            />
            <Box sx={{ overflowWrap: "anywhere" }}>
              <Typography color="text.secondary">{food.productType}</Typography>
              <Typography variant="h2" component="h1" sx={{ my: 1 }}>{food.productName}</Typography>
              <Typography variant="h3" component="p" color="secondary">Үнэ: {money(food.price)}</Typography>
              {food.description && (
                <>
                  <Typography variant="h6" component="h2" sx={{ mt: 4 }}>Хоолны орц</Typography>
                  <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: "60ch" }}>{food.description}</Typography>
                </>
              )}
              <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>ID: {food.id}</Typography>
              <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
                <Button component={RouterLink} to={`/edit/${food.id}`} variant="contained">Засах</Button>
                <BackButton />
              </Stack>
            </Box>
          </Box>
        </Page>
      )}
    </FoodLoader>
  );
}
