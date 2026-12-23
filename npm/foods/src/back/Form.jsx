import React, { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Skeleton, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { deleteFood, foodImageUrl } from "../api";
import useFoods from "../hooks/useFoods";
import { PRODUCTS } from "../products";
import { money } from "../format";
import FoodImage from "../ui/FoodImage";
import Page from "../ui/Page";

const COLUMNS = ["ID", "Хоолны нэр", "Үнэ", "Хоолны орц", "Зураг", "Хоолны төрөл", "Үйлдэл"];

const AddButton = () => (
  <Button component={RouterLink} to="/create" variant="contained" startIcon={<AddIcon />} sx={{ flexShrink: 0 }}>
    Хоол нэмэх
  </Button>
);

function RowActions({ food, disabled, onDelete }) {
  const name = food.productName;
  const sx = { px: 1.5, minWidth: 0 };
  return (
    <Stack direction="row" sx={{ ml: -1.5 }}>
      <Button component={RouterLink} to={`/read/${food.id}`} disabled={disabled} color="inherit" aria-label={`Харах: ${name}`} sx={sx}>Харах</Button>
      <Button component={RouterLink} to={`/edit/${food.id}`} disabled={disabled} color="secondary" aria-label={`Засах: ${name}`} sx={sx}>Засах</Button>
      <Button onClick={() => onDelete(food)} disabled={disabled} color="error" aria-label={`Устгах: ${name}`} sx={sx}>Устгах</Button>
    </Stack>
  );
}

function FoodTable({ foods, ...actions }) {
  return (
    <TableContainer component={Card}>
      <Table aria-label="Хоолны жагсаалт">
        <TableHead>
          <TableRow>
            {COLUMNS.map((label) => <TableCell key={label} sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{label}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {foods.map((food) => (
            <TableRow key={food.id} hover>
              <TableCell>{food.id}</TableCell>
              <TableCell sx={{ fontWeight: 600, overflowWrap: "anywhere", minWidth: 140 }}>{food.productName}</TableCell>
              <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>{money(food.price)}</TableCell>
              <TableCell sx={{ color: "text.secondary", overflowWrap: "anywhere", minWidth: 180 }}>{food.description}</TableCell>
              <TableCell>
                <FoodImage src={foodImageUrl(food.productImage)} alt={food.productName} sx={{ width: 64, height: 64, borderRadius: 2 }} />
              </TableCell>
              <TableCell>{food.productType}</TableCell>
              <TableCell><RowActions food={food} {...actions} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function FoodCards({ foods, ...actions }) {
  return (
    <Box
      component="ul" aria-label="Хоолны жагсаалт"
      sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}
    >
      {foods.map((food) => (
        <Card key={food.id} component="li" sx={{ p: 2 }}>
          <Stack direction="row" spacing={2}>
            <FoodImage src={foodImageUrl(food.productImage)} alt={food.productName} sx={{ width: 88, height: 88, flexShrink: 0, borderRadius: 3 }} />
            <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
              <Typography variant="h6" component="h2">{food.productName}</Typography>
              <Typography>Үнэ: {money(food.price)}</Typography>
              <Typography variant="body2" color="text.secondary">ID {food.id}, {food.productType}</Typography>
            </Box>
          </Stack>
          {food.description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, overflowWrap: "anywhere" }}>
              Хоолны орц: {food.description}
            </Typography>
          )}
          <Box sx={{ mt: 1 }}><RowActions food={food} {...actions} /></Box>
        </Card>
      ))}
    </Box>
  );
}

function DeleteDialog({ food, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const handleDelete = async () => {
    setBusy(true);
    setFailure("");
    try {
      await deleteFood(food.id);
    } catch (err) {
      console.error(err);
      // 404 бол хоол аль хэдийн устсан тул жагсаалтыг шинэчлэхэд хангалттай.
      if (err.response?.status !== 404) {
        setFailure(err.response?.data?.message || "Холболтоо шалгаад дахин оролдоно уу.");
        setBusy(false);
        return;
      }
    }
    onDeleted();
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} aria-labelledby="delete-title" aria-describedby="delete-text">
      <DialogTitle id="delete-title">Хоол устгах уу?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-text" sx={{ overflowWrap: "anywhere" }}>
          «{food.productName}» цэснээс устна. Буцаах боломжгүй.
        </DialogContentText>
        {failure && <Alert severity="error" sx={{ mt: 2 }}>Устгаж чадсангүй. {failure}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit" autoFocus>Болих</Button>
        <Button onClick={handleDelete} disabled={busy} variant="contained">{busy ? "Устгаж байна…" : "Устгах"}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Form() {
  const { status, foods, reload } = useFoods();
  const wide = useMediaQuery((theme) => theme.breakpoints.up("lg"), { noSsr: true });
  const [toDelete, setToDelete] = useState(null);
  const [retrying, setRetrying] = useState(false);

  const offline = status === "error";
  const rows = offline ? PRODUCTS : foods;
  const FoodList = wide ? FoodTable : FoodCards;

  const handleRetry = async () => {
    setRetrying(true);
    await reload();
    setRetrying(false);
  };
  const handleDeleted = () => {
    setToDelete(null);
    reload();
  };

  return (
    <Page title="Хоолны жагсаалт" action={<AddButton />}>
      {status === "loading" && (
        <Stack spacing={2} role="status" aria-label="Ачаалж байна">
          {[1, 2, 3, 4].map((n) => <Skeleton key={n} variant="rounded" height={96} />)}
        </Stack>
      )}
      {offline && (
        <Alert
          severity="warning" sx={{ mb: 3, flexWrap: { xs: "wrap", sm: "nowrap" } }}
          action={<Button color="inherit" onClick={handleRetry} disabled={retrying}>Дахин оролдох</Button>}
        >
          Сервертэй холбогдсонгүй. Жишээ цэс харуулж байна.
        </Alert>
      )}
      {status === "ready" && rows.length === 0 && (
        <Card sx={{ p: { xs: 3, md: 6 }, textAlign: "center" }}>
          <Typography variant="h3" component="h2">Цэсэнд хоол алга</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>Эхний хоолоо нэмбэл энд харагдана.</Typography>
          <AddButton />
        </Card>
      )}
      {rows.length > 0 && <FoodList foods={rows} disabled={offline} onDelete={setToDelete} />}
      {toDelete && <DeleteDialog food={toDelete} onClose={() => setToDelete(null)} onDeleted={handleDeleted} />}
    </Page>
  );
}
