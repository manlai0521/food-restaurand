import React, { useId, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Link, Typography } from "@mui/material";
import { money } from "../../format";
import { IngredientArt, parseIngredients } from "../../ui/ingredients";
import Plate from "../../ui/Plate";
import { AddToCart } from "../../ui/Stepper";

const PER_ROW = 3;
const EASE = "cubic-bezier(.2, .9, .25, 1.12)";
// Орцын мөрийн тоогоор: таваг хэр жижгэрэх, эхний мөр хаана эхлэх, мөр хоорондын зай (хувиар).
const LAYOUTS = [{ plate: 0.52, top: 21, step: 0 }, { plate: 0.36, top: 14, step: 32 }, { plate: 0.22, top: 11, step: 27 }];

// Орцууд тавагны дээр нум үүсгэнэ.
function placeIngredients(names, { top, step }) {
  return names.map((name, index) => {
    const row = Math.floor(index / PER_ROW);
    const inRow = Math.min(PER_ROW, names.length - row * PER_ROW);
    const offset = (index % PER_ROW) - (inRow - 1) / 2;
    return { name, left: 50 + offset * 33, top: top + row * step + Math.abs(offset) * (step ? 2 : 8) };
  });
}

// Нүүрний онцлох хоол: таваг, доор нь (өргөн дэлгэцэд зүүн талд нь) нэр, товчнууд. Байрлалыг Hero-гийн тор шийднэ.
export default function FeaturedDish({ dish }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const names = parseIngredients(dish.description).slice(0, PER_ROW * LAYOUTS.length);
  const layout = LAYOUTS[Math.max(0, Math.ceil(names.length / PER_ROW) - 1)];
  const ingredients = placeIngredients(names, layout);

  return (
    <>
      <Box sx={{ gridArea: "plate", position: "relative", display: "grid", placeItems: "center" }}>
        <Plate
          src={dish.productImage} alt={dish.productName} loading="eager" rim={0} lip={0}
          imageSx={{ objectPosition: "50% 72%" }}
          sx={{
            // Хөх дэвсгэр дээр хүрээ нь харагдахын тулд цагаан ирмэгийн дотор хөх зураас татна
            width: { xs: 204, sm: 300, md: "min(100%, 520px)" }, p: { xs: "14px", md: "30px" },
            backgroundImage: { xs: "radial-gradient(closest-side, #FFF calc(100% - 9px), #1746A2 calc(100% - 8px), #1746A2 calc(100% - 5px), #FFF calc(100% - 4px))", md: "radial-gradient(closest-side, #FFF calc(100% - 17px), #1746A2 calc(100% - 16px), #1746A2 calc(100% - 10px), #FFF calc(100% - 9px))" },
            transformOrigin: "50% 100%", transform: open ? `scale(${layout.plate})` : "none", transition: `transform .7s ${EASE}`,
          }}
        />
        <Box
          component="ul" id={listId} aria-label={`${dish.productName}: орц`}
          sx={{
            position: "absolute", inset: 0, width: "100%", maxWidth: 560, mx: "auto", p: 0, my: 0, listStyle: "none", pointerEvents: "none",
            visibility: open ? "visible" : "hidden", transition: `visibility 0s ${open ? "0s" : ".6s"}`,
          }}
        >
          {ingredients.map(({ name, left, top }, index) => (
            <Box
              key={name} component="li"
              sx={{
                position: "absolute", width: "32%", display: "grid", justifyItems: "center", gap: 0.5,
                // Хаалттай үед бүгд тавган дотор цугларна.
                left: open ? `${left}%` : "50%", top: open ? `${top}%` : "70%",
                opacity: open ? 1 : 0,
                transform: `translate(-50%, -50%) scale(${open ? 1 : 0.25}) rotate(${open ? 0 : (index % 2 ? 50 : -50)}deg)`,
                transition: `left .65s ${EASE}, top .65s ${EASE}, transform .65s ${EASE}, opacity .3s ease`,
                transitionDelay: `${index * 70}ms`,
              }}
            >
              <Box sx={{ width: layout.step ? { xs: 36, md: 72 } : { xs: 60, md: 124 }, aspectRatio: "1" }}><IngredientArt name={name} /></Box>
              <Typography sx={{ fontWeight: 600, fontSize: { xs: ".875rem", md: "1.0625rem" }, lineHeight: 1.2, textAlign: "center", overflowWrap: "anywhere" }}>
                {name}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      <Box sx={{ gridArea: "dish", minWidth: 0, display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", justifyContent: "space-between", pt: { md: 3 }, borderTop: { md: 1 }, borderColor: { md: "rgba(201,216,245,.4)" } }}>
        <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <Typography variant="h3" component="h2">
            <Link component={RouterLink} to={`/food/${dish.id}`} color="inherit" underline="hover">{dish.productName}</Link>
          </Typography>
          <Typography sx={{ fontWeight: 600 }}>{money(dish.price)}</Typography>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, "& .MuiInputBase-root, & .MuiStack-root": { color: "text.primary" } }}>
          {ingredients.length > 0 && (
            <Button variant="outlined" color="inherit" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
              {open ? "Орцыг нийлүүлэх" : "Орцыг салгах"}
            </Button>
          )}
          <AddToCart id={dish.id} name={dish.productName} />
        </Box>
      </Box>
    </>
  );
}
