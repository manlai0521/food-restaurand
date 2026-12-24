import React, { useContext } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { ShopContext } from "../../context/shop-context";
import { money } from "../../format";
import FoodImage from "../../ui/FoodImage";
import { IngredientArt, parseIngredients } from "../../ui/ingredients";
import Page from "../../ui/Page";
import { AddToCart } from "../../ui/Stepper";
import { CartBar } from "./cart-bar";
import { Product } from "./product";

const SIMILAR = 4;

export default function Food() {
  const { id } = useParams();
  const { menu } = useContext(ShopContext);
  const food = menu.find((item) => String(item.id) === id);

  if (!food) {
    return (
      <Page title="Ийм хоол алга" intro="Цэснээс хасагдсан байж магадгүй.">
        <Button component={RouterLink} to="/" variant="contained">Хоолны цэс үзэх</Button>
      </Page>
    );
  }

  const ingredients = parseIngredients(food.description);
  const similar = menu.filter((item) => item.productType === food.productType && item.id !== food.id && !item.soldOut).slice(0, SIMILAR);

  return (
    <Page tabTitle={food.productName}>
      <Button component={RouterLink} to="/" color="inherit" startIcon={<ArrowBackIcon />} sx={{ ml: { xs: -2, md: -2.5 }, mb: 2, mt: { xs: -2, md: -3 } }}>
        Хоолны цэс
      </Button>
      <Box sx={{ display: "grid", gap: { xs: 3, md: 7 }, alignItems: "center", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
        <FoodImage
          src={food.productImage} alt={food.productName} loading="eager"
          sx={{ height: { xs: 300, md: 480 }, borderRadius: 5, ...(food.soldOut && { filter: "grayscale(1)", opacity: 0.55 }) }}
        />
        <Box sx={{ overflowWrap: "anywhere" }}>
          <Typography color="text.secondary">{food.productType}</Typography>
          <Typography variant="h2" component="h1" sx={{ mt: 0.5 }}>{food.productName}</Typography>
          <Typography variant="h3" component="p" color="secondary" sx={{ mt: 1.5 }}>{money(food.price)}</Typography>
          {ingredients.length > 0 && (
            <>
              <Typography variant="h6" component="h2" sx={{ mt: 3 }}>Орц</Typography>
              <Box component="ul" aria-label="Орц" sx={{ listStyle: "none", m: 0, mt: 1, p: 0, display: "flex", flexWrap: "wrap", gap: 2 }}>
                {ingredients.map((name) => (
                  <Box key={name} component="li" sx={{ width: 88, textAlign: "center" }}>
                    <Box sx={{ width: 56, height: 56, mx: "auto", mb: 0.5 }}><IngredientArt name={name} /></Box>
                    <Typography variant="body2">{name}</Typography>
                  </Box>
                ))}
              </Box>
            </>
          )}
          <Box sx={{ mt: 4 }}>
            {food.soldOut
              ? <Typography sx={{ fontWeight: 600 }}>Энэ хоол одоогоор дууссан.</Typography>
              : <AddToCart id={food.id} name={food.productName} sx={{ width: { xs: "100%", sm: 260 } }} />}
          </Box>
        </Box>
      </Box>
      {similar.length > 0 && (
        <Box component="section" aria-labelledby="similar-title" sx={{ mt: { xs: 6, md: 9 } }}>
          <Typography id="similar-title" variant="h3" component="h2" sx={{ mb: 2 }}>Ижил төрлийн хоол</Typography>
          <Box sx={{ display: "grid", gap: { xs: 1.5, md: 3 }, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
            {similar.map((item) => <Product key={item.id} data={item} />)}
          </Box>
        </Box>
      )}
      <CartBar />
    </Page>
  );
}
