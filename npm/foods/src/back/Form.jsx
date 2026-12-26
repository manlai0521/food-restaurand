import React, { useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import {
  Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem, Skeleton,
  Snackbar, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography, useMediaQuery,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { deleteFood, FOOD_TYPES, foodImageUrl, setFoodAvailable } from "../api";
import useFoods from "../hooks/useFoods";
import { PRODUCTS } from "../products";
import { money } from "../format";
import FoodImage from "../ui/FoodImage";
import Page from "../ui/Page";

const COLUMNS = ["ID", "Хоолны нэр", "Үнэ", "Хоолны орц", "Зураг", "Хоолны төрөл", "Захиалж болно", "Үйлдэл"];

const AddButton = () => (
  <Button component={RouterLink} to="/create" variant="contained" startIcon={<AddIcon />} sx={{ flexShrink: 0 }}>
    Хоол нэмэх
  </Button>
);

const ALL = "Бүгд";

function AvailableSwitch({ food, disabled, onAvailable, label }) {
  const [busy, setBusy] = useState(false);
  const change = async (event) => {
    setBusy(true);
    await onAvailable(food, event.target.checked);
    setBusy(false);
  };
  const control = (
    <Switch
      color="secondary" checked={food.available !== 0} disabled={disabled || busy} onChange={change}
      slotProps={{ input: { "aria-label": `Захиалж болно: ${food.productName}` } }}
    />
  );
  return label ? <FormControlLabel control={control} label={food.available !== 0 ? "Захиалж болно" : "Дууссан"} /> : control;
}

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
                <FoodImage src={foodImageUrl(food.productImage)} alt={food.productName} sx={{ width: 64, height: 64, borderRadius: "10px" }} />
              </TableCell>
              <TableCell>{food.productType}</TableCell>
              <TableCell><AvailableSwitch food={food} {...actions} /></TableCell>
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
            <FoodImage src={foodImageUrl(food.productImage)} alt={food.productName} sx={{ width: 88, height: 88, flexShrink: 0, borderRadius: "10px" }} />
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
          <Box sx={{ mt: 1 }}>
            <AvailableSwitch food={food} label {...actions} />
            <RowActions food={food} {...actions} />
          </Box>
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
  const [search, setSearch] = useState("");
  const [type, setType] = useState(ALL);
  const { state } = useLocation(); // хоол нэмсэн, зассан хуудаснаас ирсэн мэдэгдэл
  const navigate = useNavigate();
  const [notice, setNotice] = useState(state?.message ? { severity: "success", text: state.message } : null);
  const [noticeOpen, setNoticeOpen] = useState(Boolean(state?.message));
  const notify = (severity, text) => { setNotice({ severity, text }); setNoticeOpen(true); };

  const offline = status === "error";
  const rows = offline ? PRODUCTS : foods;
  const text = search.trim().toLowerCase();
  const visible = rows.filter((food) => (type === ALL || food.productType === type)
    && `${food.productName} ${food.description}`.toLowerCase().includes(text));
  const FoodList = wide ? FoodTable : FoodCards;

  const handleRetry = async () => {
    setRetrying(true);
    await reload();
    setRetrying(false);
  };
  const handleDeleted = () => {
    notify("success", `«${toDelete.productName}» устлаа`);
    setToDelete(null);
    reload();
  };
  const handleAvailable = async (food, available) => {
    try {
      await setFoodAvailable(food.id, available);
      notify("success", available ? `«${food.productName}» дахин захиалж болно` : `«${food.productName}» дууссан гэж харагдана`);
    } catch (err) {
      console.error(err);
      notify("error", err.response?.data?.message || "Төлөвийг сольж чадсангүй. Дахин оролдоно уу.");
    }
    await reload();
  };
  const closeNotice = (event, reason) => {
    if (reason === "clickaway") return;
    setNoticeOpen(false);
    if (state?.message) navigate("/form", { replace: true, state: null }); // дахин ачаалахад давтагдахгүй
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
      {rows.length > 0 && (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3, maxWidth: { sm: 640 } }}>
          <TextField size="small" type="search" label="Хоол хайх" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} />
          <TextField size="small" select label="Төрөл" value={type} onChange={(event) => setType(event.target.value)} sx={{ width: { sm: 220 }, flexShrink: 0 }}>
            {[ALL, ...FOOD_TYPES].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
        </Stack>
      )}
      {rows.length > 0 && visible.length === 0 && <Typography color="text.secondary">Хайлтад тохирох хоол алга.</Typography>}
      {visible.length > 0 && <FoodList foods={visible} disabled={offline} onDelete={setToDelete} onAvailable={handleAvailable} />}
      <Snackbar open={noticeOpen} autoHideDuration={5000} onClose={closeNotice}>
        {notice && <Alert severity={notice.severity} variant="filled" onClose={closeNotice} closeText="Хаах">{notice.text}</Alert>}
      </Snackbar>
      {toDelete && <DeleteDialog food={toDelete} onClose={() => setToDelete(null)} onDeleted={handleDeleted} />}
    </Page>
  );
}
