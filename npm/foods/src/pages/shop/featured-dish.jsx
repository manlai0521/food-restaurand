import React, { useContext, useId, useState } from "react";
import { Box, Button, Paper, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { ShopContext } from "../../context/shop-context";
import FoodImage from "../../ui/FoodImage";
import { IngredientArt, parseIngredients } from "../../ui/ingredients";

const PER_ROW = 3;
const EASE = "cubic-bezier(.2, .9, .25, 1.12)";

// Орц бүрийн байрлал (хувиар). Аяга зургийн доод хэсэгт байгаа тул орцууд түүний дээр нум үүсгэнэ.
function placeIngredients(names) {
  const rows = Math.ceil(names.length / PER_ROW);
  return names.map((name, index) => {
    const row = Math.floor(index / PER_ROW);
    const inRow = Math.min(PER_ROW, names.length - row * PER_ROW);
    const offset = (index % PER_ROW) - (inRow - 1) / 2;
    const top = rows === 1 ? 29 : 17 + row * (58 / rows);
    return { name, left: 50 + offset * 31, top: top + Math.abs(offset) * (rows === 1 ? 7 : 2) };
  });
}

export default function FeaturedDish({ dish }) {
  const { addToCart, cartItems } = useContext(ShopContext);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = cartItems[dish.id] || 0;
  const label = count > 0 ? `Захиалах (${count})` : "Захиалах";
  const ingredients = placeIngredients(parseIngredients(dish.description));

  return (
    <Box>
      <Box
        sx={{
          position: "relative", overflow: "hidden", borderRadius: "28px", bgcolor: "background.paper",
          height: { xs: 380, md: "min(60vh, 540px)" }, minHeight: 360,
        }}
      >
        <FoodImage
          src={dish.productImage}
          alt={dish.productName}
          sx={{
            height: "100%", objectPosition: "50% 68%", transformOrigin: "50% 100%",
            transform: open ? "translateY(17%)" : "none", transition: `transform .7s ${EASE}`,
          }}
        />
        <Box
          sx={{
            position: "absolute", inset: 0, pointerEvents: "none", opacity: open ? 1 : 0, transition: "opacity .45s ease",
            background: "linear-gradient(#16211B 0%, rgba(22,33,27,.94) 48%, rgba(22,33,27,.12) 80%)",
          }}
        />
        <Box
          component="ul" id={listId} aria-label={`${dish.productName}: орц`}
          sx={{
            position: "absolute", inset: 0, m: 0, p: 0, listStyle: "none", pointerEvents: "none",
            visibility: open ? "visible" : "hidden", transition: `visibility 0s ${open ? "0s" : ".6s"}`,
          }}
        >
          {ingredients.map(({ name, left, top }, index) => (
            <Box
              key={name} component="li"
              sx={{
                position: "absolute", width: "31%", display: "grid", justifyItems: "center", gap: 0.75,
                // Хаалттай үед бүгд аяган дотор цугларна.
                left: open ? `${left}%` : "50%", top: open ? `${top}%` : "68%",
                opacity: open ? 1 : 0,
                transform: `translate(-50%, -50%) scale(${open ? 1 : 0.25}) rotate(${open ? 0 : (index % 2 ? 50 : -50)}deg)`,
                transition: `left .65s ${EASE}, top .65s ${EASE}, transform .65s ${EASE}, opacity .3s ease`,
                transitionDelay: `${index * 70}ms`,
              }}
            >
              <Box sx={{ width: "100%", display: "grid", justifyItems: "center" }}>
                <Box sx={{ width: ingredients.length > PER_ROW ? "clamp(52px, 56%, 88px)" : "clamp(76px, 82%, 136px)", aspectRatio: "1", filter: "drop-shadow(0 14px 12px rgba(0,0,0,.45))" }}>
                  <IngredientArt name={name} />
                </Box>
              </Box>
              <Typography sx={{ fontWeight: 600, fontSize: { xs: ".9375rem", sm: "1.0625rem" }, lineHeight: 1.25, textAlign: "center", overflowWrap: "anywhere" }}>
                {name}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      <Paper
        elevation={0}
        sx={{
          position: "relative", mt: -5, mx: { xs: 1.5, sm: 3 }, p: 2, pl: 2.5, borderRadius: "20px",
          display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", justifyContent: "space-between",
        }}
      >
        <Box>
          <Typography variant="h3" component="h2">{dish.productName}</Typography>
          <Typography color="text.secondary">Үнэ: {dish.price}</Typography>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {ingredients.length > 0 && (
            <Button variant="outlined" color="inherit" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
              {open ? "Орцыг нийлүүлэх" : "Орцыг салгах"}
            </Button>
          )}
          <Button
            variant="contained" color="secondary" startIcon={<AddIcon />}
            aria-label={`${label}, ${dish.productName}`} onClick={() => addToCart(dish.id)}
          >
            {label}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
