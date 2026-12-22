import React, { useContext, useState } from "react";
import { Link as RouterLink, NavLink } from "react-router-dom";
import {
  AppBar, Badge, Box, Button, Container, Drawer, IconButton, List, ListItemButton, ListItemText, Toolbar, Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import { ShopContext } from "../context/shop-context";

const LINKS = [
  { to: "/", label: "Хоолны цэс", end: true },
  { to: "/choose", label: "Хэрэглэгч" },
  { to: "/feedback", label: "Санал хүсэлт" },
];

export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { getTotalCartCount } = useContext(ShopContext);
  const count = getTotalCartCount();
  const close = () => setOpen(false);

  return (
    <AppBar position="sticky" color="default" elevation={0} sx={{ bgcolor: "background.default", borderBottom: 1, borderColor: "divider" }}>
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ gap: 1, minHeight: { xs: 64, md: 76 } }}>
          <Typography
            component={RouterLink} to="/" variant="h3"
            sx={{ color: "text.primary", textDecoration: "none", mr: { md: 5 } }}
          >
            Хоол
          </Typography>

          <Box component="nav" aria-label="Үндсэн цэс" sx={{ display: { xs: "none", md: "flex" }, gap: 0.5 }}>
            {LINKS.map(({ to, label, end }) => (
              <Button
                key={to} component={NavLink} to={to} end={end} color="inherit"
                sx={{ color: "text.secondary", "&.active": { color: "text.primary", bgcolor: "background.paper" } }}
              >
                {label}
              </Button>
            ))}
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <IconButton component={RouterLink} to="/cart" color="inherit" aria-label={`Сагс, ${count} хоол`}>
            <Badge badgeContent={count} color="primary"><ShoppingBagOutlinedIcon /></Badge>
          </IconButton>
          <Button component={RouterLink} to="/login" variant="contained" color="secondary" sx={{ display: { xs: "none", md: "inline-flex" } }}>
            Нэвтрэх
          </Button>
          <IconButton color="inherit" aria-label="Цэс нээх" onClick={() => setOpen(true)} sx={{ display: { md: "none" } }}>
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </Container>

      <Drawer anchor="right" open={open} onClose={close}>
        <Box component="nav" aria-label="Гар утасны цэс" sx={{ width: 280, p: 2 }}>
          <Box sx={{ textAlign: "right" }}>
            <IconButton aria-label="Цэс хаах" onClick={close}><CloseIcon /></IconButton>
          </Box>
          <List>
            {[...LINKS, { to: "/login", label: "Нэвтрэх" }].map(({ to, label, end }) => (
              <ListItemButton
                key={to} component={NavLink} to={to} end={end} onClick={close}
                sx={{ borderRadius: 2, "&.active": { bgcolor: "divider" } }}
              >
                <ListItemText primary={label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </Drawer>
    </AppBar>
  );
};
