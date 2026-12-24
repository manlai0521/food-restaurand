import React, { useContext, useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ShopContext } from "../../context/shop-context";
import { CartBar } from "./cart-bar";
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
        pt: { xs: 3, md: 5 }, pb: { xs: 2, md: 5 },
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
        gap: { xs: 3, md: 8 },
        alignItems: "center",
      }}
    >
      <Box>
        <Typography variant="h1">Халуун хоолоо сонгоод захиалаарай</Typography>
        <Typography color="text.secondary" sx={{ display: { xs: "none", md: "block" }, mt: 2.5, fontSize: "1.125rem", maxWidth: "42ch" }}>
          Нэгдүгээр, хоёрдугаар хоол, уух зүйлсээ эндээс сонгоно.
        </Typography>
        <Box sx={{ mt: { xs: 2.5, md: 4 }, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
          <Button variant="contained" size="large" onClick={onShowMenu}>Цэс үзэх</Button>
          <Button component={RouterLink} to="/cart" variant="outlined" color="inherit" size="large" sx={{ display: { xs: "none", md: "inline-flex" } }}>Сагс харах</Button>
        </Box>
      </Box>

      {featured && <FeaturedDish key={featured.id} dish={featured} />}
    </Box>
  );
}

function Shop() {
  const [type, setType] = useState(ALL);
  const [search, setSearch] = useState("");
  const menuRef = useRef(null);
  const { menu, loadMenu } = useContext(ShopContext);
  const types = [ALL, ...new Set(menu.map((product) => product.productType))];
  const inStock = menu.filter((product) => !product.soldOut);
  // Сонгосон төрлийн хоол бүгд хасагдсан бол бүх цэсийг харуулна.
  const shownType = types.includes(type) ? type : ALL;
  const text = search.trim().toLowerCase();
  const visible = menu.filter((product) => (shownType === ALL || product.productType === shownType)
    && `${product.productName} ${product.description}`.toLowerCase().includes(text));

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
        <TextField
          type="search" size="small" label="Хоол хайх" autoComplete="off" value={search}
          onChange={(event) => setSearch(event.target.value)} sx={{ mb: 2, maxWidth: { sm: 360 } }}
        />
        <ToggleButtonGroup
          exclusive value={shownType} aria-label="Хоолны төрөл" sx={filterSx}
          onChange={(event, next) => { if (next !== null) setType(next); }}
        >
          {types.map((name) => <ToggleButton key={name} value={name}>{name}</ToggleButton>)}
        </ToggleButtonGroup>
        <Box sx={{ ...gridSx, mt: 3 }}>
          {visible.map((product) => <Product key={product.id} data={product} />)}
        </Box>
        {menu.length === 0 && <Typography color="text.secondary">Цэсэнд одоогоор хоол алга.</Typography>}
        {menu.length > 0 && visible.length === 0 && (
          <Box role="status">
            <Typography color="text.secondary">«{search.trim()}» гэсэн хоол олдсонгүй.</Typography>
            <Button color="secondary" sx={{ mt: 1, ml: { xs: -2, md: -2.5 } }} onClick={() => { setSearch(""); setType(ALL); }}>Бүх хоолыг харах</Button>
          </Box>
        )}
      </Box>
      <CartBar />
    </Container>
  );
}

export default Shop;
