import React from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert, Button, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { foodImageUrl } from "../../api";
import useFoods from "../../hooks/useFoods";
import { PRODUCTS } from "../../products";
import { money } from "../../format";
import FoodImage from "../../ui/FoodImage";
import Page from "../../ui/Page";

const COLUMNS = ["ID", "Хоолны нэр", "Үнэ", "Хоолны орц", "Зураг", "Хоолны төрөл"];

function Product12() {
  const { status, foods } = useFoods();
  const rows = status === "error"
    ? PRODUCTS
    : foods.map((food) => ({ ...food, productImage: foodImageUrl(food.productImage) }));

  return (
    <Page
      title="Хоолны жагсаалт"
      action={
        <Button component={RouterLink} to="/create" variant="contained" startIcon={<AddIcon />} sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}>
          Нэмэх
        </Button>
      }
    >
      {status === "error" && (
        <Alert severity="info" sx={{ mb: 3 }}>Сервертэй холбогдсонгүй. Жишээ цэс харуулж байна.</Alert>
      )}
      {status === "loading" ? (
        <CircularProgress color="secondary" aria-label="Ачаалж байна" />
      ) : (
        <TableContainer component={Paper} elevation={0} tabIndex={0} role="region" aria-label="Хоолны жагсаалт">
          <Table sx={{ minWidth: 760 }}>
            <TableHead>
              <TableRow>
                {COLUMNS.map((name) => <TableCell key={name}>{name}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((food) => (
                <TableRow key={food.id}>
                  <TableCell>{food.id}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{food.productName}</TableCell>
                  <TableCell>{money(food.price)}</TableCell>
                  <TableCell>{food.description}</TableCell>
                  <TableCell>
                    <FoodImage src={food.productImage} alt={food.productName} sx={{ width: 80, height: 60, borderRadius: "10px" }} />
                  </TableCell>
                  <TableCell>{food.productType}</TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={COLUMNS.length}>Одоогоор хоол бүртгээгүй байна.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Page>
  );
}

export default Product12;
