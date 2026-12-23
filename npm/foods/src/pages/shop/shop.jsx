import React, { useContext, useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, Paper, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ShopContext } from "../../context/shop-context";
import { money } from "../../format";
import FeaturedDish from "./featured-dish";
import { Product } from "./product";

const ALL = "Бүгд";
const FEATURED_ID = 4;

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

function Hero({ featured, onShowMenu }) {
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

      {featured && <FeaturedDish key={featured.id} dish={featured} />}
    </Box>
  );
}

// Утсан дээр сагс үргэлж гарын дор байна. Компьютерт толгой хэсгийн сагс харагдаж байдаг.
function CartBar() {
  const { getTotalCartAmount, getTotalCartCount } = useContext(ShopContext);
  const count = getTotalCartCount();
  if (count === 0) return null;
  return (
    <Paper
      elevation={8}
      sx={{
        display: { xs: "flex", md: "none" }, position: "sticky", bottom: 12, zIndex: "appBar", mt: 3, p: 1.5, pl: 2.5,
        borderRadius: 999, border: 1, borderColor: "divider", alignItems: "center", justifyContent: "space-between", gap: 2,
      }}
    >
      <Typography sx={{ fontWeight: 600 }}>{count} хоол, {money(getTotalCartAmount())}</Typography>
      <Button component={RouterLink} to="/cart" variant="contained">Сагс руу</Button>
    </Paper>
  );
}

function Shop() {
  const [type, setType] = useState(ALL);
  const menuRef = useRef(null);
  const { menu, loadMenu } = useContext(ShopContext);
  const types = [ALL, ...new Set(menu.map((product) => product.productType))];
  const inStock = menu.filter((product) => !product.soldOut);
  // Сонгосон төрлийн хоол бүгд хасагдсан бол бүх цэсийг харуулна.
  const shownType = types.includes(type) ? type : ALL;
  const visible = shownType === ALL ? menu : menu.filter((product) => product.productType === shownType);

  useEffect(() => { loadMenu(); }, [loadMenu]);

  const showMenu = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    menuRef.current.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <Container component="main" maxWidth="lg" sx={{ pb: { xs: 6, md: 10 } }}>
      <Hero featured={inStock.find((product) => product.id === FEATURED_ID) || inStock[0]} onShowMenu={showMenu} />

      <Box component="section" ref={menuRef} aria-labelledby="menu-title" sx={{ pt: { xs: 3, md: 5 }, scrollMarginTop: 72 }}>
        <Typography id="menu-title" variant="h2" sx={{ mb: 2 }}>Хоолны цэс</Typography>
        <ToggleButtonGroup
          exclusive value={shownType} aria-label="Хоолны төрөл" sx={filterSx}
          onChange={(event, next) => { if (next !== null) setType(next); }}
        >
          {types.map((name) => <ToggleButton key={name} value={name}>{name}</ToggleButton>)}
        </ToggleButtonGroup>
        <Box sx={gridSx}>
          {visible.map((product) => <Product key={product.id} data={product} />)}
        </Box>
        {menu.length === 0 && <Typography color="text.secondary">Цэсэнд одоогоор хоол алга.</Typography>}
      </Box>
      <CartBar />
    </Container>
  );
}

export default Shop;
