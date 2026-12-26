import React, { useContext, useEffect, useRef, useState } from "react";
import { Box, Button, Container, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ShopContext } from "../../context/shop-context";
import { CartBar } from "./cart-bar";
import FeaturedDish from "./featured-dish";
import { palette } from "../../theme";
import { Product, productGridSx } from "./product";

const ALL = "Бүгд";
const FEATURED_ID = 4;

const filterSx = {
  display: "flex",
  gap: 1,
  py: 1,
  mx: { xs: -2, sm: 0 },
  px: { xs: 2, sm: 0 },
  overflowX: "auto",
  scrollbarWidth: "none",
  "& .MuiToggleButton-root": {
    flexShrink: 0,
    minHeight: 44,
    px: 2.25,
    m: 0,
    border: 0,
    borderRadius: "10px",
    bgcolor: "background.paper",
    whiteSpace: "nowrap",
  },
};

function Hero({ featured, onShowMenu }) {
  return (
    <Box component="section" sx={{ bgcolor: "secondary.main", color: "secondary.contrastText", overflow: "hidden" }}>
      <Container
        maxWidth="lg"
        sx={{
          pt: { xs: 2.5, md: 6 }, pb: { xs: 2.5, md: 6 }, display: "grid", alignItems: "center",
          columnGap: 8, rowGap: { xs: 2, md: 4 },
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 11fr) minmax(0, 10fr)" },
          gridTemplateAreas: { xs: '"title" "plate" "dish"', md: '"title plate" "dish plate"' },
        }}
      >
        <Box sx={{ gridArea: "title", alignSelf: { md: "end" } }}>
          <Typography variant="h1" sx={{ textWrap: "balance" }}>Халуун хоолоо сонгоод захиалаарай</Typography>
          <Box sx={{ display: { xs: "none", md: "block" } }}>
            <Typography sx={{ mt: 2.5, mb: 3.5, fontSize: "1.125rem", color: palette.mist, maxWidth: "42ch" }}>
              Ширээнээсээ эсвэл очиж авахаар захиалж, QPay эсвэл бэлнээр төлнө.
            </Typography>
            <Button variant="outlined" color="inherit" size="large" onClick={onShowMenu}>Цэс үзэх</Button>
          </Box>
        </Box>
        {featured && <FeaturedDish key={featured.id} dish={featured} />}
      </Container>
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
    <Box component="main">
      <Hero featured={inStock.find((product) => product.id === FEATURED_ID) || inStock[0]} onShowMenu={showMenu} />

      <Container maxWidth="lg" sx={{ pb: { xs: 3, md: 10 } }}>
        <Box component="section" ref={menuRef} aria-labelledby="menu-title" sx={{ pt: { xs: 3, md: 7 }, scrollMarginTop: 64 }}>
          <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.5, alignItems: { sm: "center" }, justifyContent: "space-between" }}>
            <Typography id="menu-title" variant="h2">Хоолны цэс</Typography>
            <TextField
              type="search" size="small" label="Хоол хайх" autoComplete="off" value={search}
              onChange={(event) => setSearch(event.target.value)} sx={{ maxWidth: { sm: 320 } }}
            />
          </Box>
          {/* Доош гүйлгэсэн ч төрлөө солих боломжтой */}
          <Box sx={{ position: "sticky", top: { xs: 64, md: 76 }, zIndex: 2, bgcolor: "background.default", mt: 1.5 }}>
            <ToggleButtonGroup
              exclusive value={shownType} aria-label="Хоолны төрөл" sx={filterSx}
              onChange={(event, next) => { if (next !== null) setType(next); }}
            >
              {types.map((name) => <ToggleButton key={name} value={name}>{name}</ToggleButton>)}
            </ToggleButtonGroup>
          </Box>
          {types.slice(1).map((name) => {
            const dishes = visible.filter((product) => product.productType === name);
            return dishes.length > 0 && (
              <Box key={name} component="section" aria-label={name} sx={{ mt: { xs: 2, md: 4 }, "& + &": { mt: { xs: 5, md: 9 } } }}>
                <Typography variant="h3" component="p" aria-hidden="true" sx={{ color: "secondary.main", mb: { xs: 0.5, md: 3 } }}>{name}</Typography>
                <Box sx={productGridSx}>
                  {dishes.map((product) => <Product key={product.id} data={product} />)}
                </Box>
              </Box>
            );
          })}
          {menu.length === 0 && <Typography color="text.secondary">Цэсэнд одоогоор хоол алга.</Typography>}
          {menu.length > 0 && visible.length === 0 && (
            <Box role="status" sx={{ mt: 2 }}>
              <Typography color="text.secondary">«{search.trim()}» гэсэн хоол олдсонгүй.</Typography>
              <Button color="secondary" sx={{ mt: 1, ml: -2.5 }} onClick={() => { setSearch(""); setType(ALL); }}>Бүх хоолыг харах</Button>
            </Box>
          )}
        </Box>
        <CartBar />
      </Container>
    </Box>
  );
}

export default Shop;
