import React, { useContext, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, Paper, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { foodImageUrl } from "../../api";
import { ShopContext } from "../../context/shop-context";
import useFoods from "../../hooks/useFoods";
import { PRODUCTS } from "../../products";
import FoodImage from "../../ui/FoodImage";
import { Product } from "./product";

const ALL = "Бүгд";
const TYPES = [ALL, ...new Set(PRODUCTS.map((product) => product.productType))];
const FEATURED = PRODUCTS.find((product) => product.id === 4);

const gridSx = {
  display: "grid",
  gap: { xs: 2, md: 3 },
  gridTemplateColumns: "minmax(0, 1fr)",
  "@media (min-width: 480px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
  "@media (min-width: 900px)": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  "@media (min-width: 1200px)": { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" },
};

const filterSx = {
  display: "flex",
  gap: 1,
  p: 0.5,
  mx: -0.5,
  mb: 3,
  overflowX: "auto",
  "& .MuiToggleButton-root": {
    flexShrink: 0,
    minHeight: 44,
    px: 2.5,
    m: 0,
    border: 1,
    borderColor: "divider",
    borderRadius: 999,
    color: "text.primary",
    whiteSpace: "nowrap",
  },
  "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
    bgcolor: "text.primary",
    borderColor: "text.primary",
    color: "background.default",
  },
};

function Hero({ onShowMenu }) {
  const { addToCart, cartItems } = useContext(ShopContext);
  const count = cartItems[FEATURED.id] || 0;
  const label = count > 0 ? `Захиалах (${count})` : "Захиалах";

  return (
    <Box
      component="section"
      sx={{
        py: { xs: 4, md: 5 },
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
        gap: { xs: 4, md: 8 },
        alignItems: "center",
      }}
    >
      <Box>
        <Typography variant="h1">Халуун хоолоо сонгоод захиалаарай</Typography>
        <Typography color="text.secondary" sx={{ mt: 2.5, fontSize: "1.125rem", maxWidth: "42ch" }}>
          Нэгдүгээр, хоёрдугаар хоол, уух зүйлсээ эндээс сонгоно.
        </Typography>
        <Box sx={{ mt: 4, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
          <Button variant="contained" size="large" onClick={onShowMenu}>Цэс үзэх</Button>
          <Button component={RouterLink} to="/cart" variant="outlined" color="inherit" size="large">Сагс харах</Button>
        </Box>
      </Box>

      <Box>
        <FoodImage
          src={FEATURED.productImage}
          alt={FEATURED.productName}
          sx={{ height: { xs: 340, md: "min(56vh, 520px)" }, minHeight: 300, borderRadius: "28px", objectPosition: "50% 68%" }}
        />
        <Paper
          elevation={0}
          sx={{
            position: "relative",
            mt: -5,
            mx: { xs: 2, sm: 4 },
            p: 2,
            pl: 2.5,
            borderRadius: "20px",
            display: "flex",
            flexWrap: "wrap",
            gap: 1.5,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box>
            <Typography variant="h3" component="h2">{FEATURED.productName}</Typography>
            <Typography color="text.secondary">Үнэ: {FEATURED.price}</Typography>
          </Box>
          <Button
            variant="contained" color="secondary" startIcon={<AddIcon />}
            aria-label={`${label}, ${FEATURED.productName}`} onClick={() => addToCart(FEATURED.id)}
          >
            {label}
          </Button>
        </Paper>
      </Box>
    </Box>
  );
}

function Shop() {
  const [type, setType] = useState(ALL);
  const menuRef = useRef(null);
  const { status, foods } = useFoods();
  const visible = type === ALL ? PRODUCTS : PRODUCTS.filter((product) => product.productType === type);

  const showMenu = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    menuRef.current.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <Container component="main" maxWidth="lg" sx={{ pb: { xs: 6, md: 10 } }}>
      <Hero onShowMenu={showMenu} />

      <Box component="section" ref={menuRef} aria-labelledby="menu-title" sx={{ pt: { xs: 3, md: 5 }, scrollMarginTop: 72 }}>
        <Typography id="menu-title" variant="h2" sx={{ mb: 2 }}>Хоолны цэс</Typography>
        <ToggleButtonGroup
          exclusive value={type} aria-label="Хоолны төрөл" sx={filterSx}
          onChange={(event, next) => { if (next !== null) setType(next); }}
        >
          {TYPES.map((name) => <ToggleButton key={name} value={name}>{name}</ToggleButton>)}
        </ToggleButtonGroup>
        <Box sx={gridSx}>
          {visible.map((product) => <Product key={product.id} data={product} />)}
        </Box>
      </Box>

      {status === "ready" && foods.length > 0 && (
        <Box component="section" aria-labelledby="new-title" sx={{ pt: { xs: 7, md: 10 } }}>
          <Typography id="new-title" variant="h2" sx={{ mb: 3 }}>Шинэ хоол</Typography>
          <Box sx={gridSx}>
            {foods.map((food) => (
              <Product key={food.id} data={{ ...food, productImage: foodImageUrl(food.productImage) }} displayOnly />
            ))}
          </Box>
        </Box>
      )}
    </Container>
  );
}

export default Shop;
