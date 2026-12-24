import React, { useContext } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, IconButton, Paper, Stack, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { ShopContext } from "../../context/shop-context";
import { money } from "../../format";
import FoodImage from "../../ui/FoodImage";
import Page from "../../ui/Page";
import { Stepper } from "../../ui/Stepper";

// failure: илгээх үед сагсанд байсан бүх хоол дууссан бол шалтгаан нь
export const EmptyCart = ({ failure }) => (
  <Stack spacing={3} sx={{ py: { xs: 4, md: 8 }, alignItems: "flex-start" }}>
    {failure && <Alert severity="error">{failure}</Alert>}
    <Typography variant="h3" component="p">Захиалга хоосон байна</Typography>
    <Button component={RouterLink} to="/" variant="contained">Цэс үзэх</Button>
  </Stack>
);

export const CartItem = ({ data }) => {
  const { id, productName, price, productImage, description } = data;
  const { cartItems, updateCartItemCount } = useContext(ShopContext);
  const count = cartItems[id];

  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        alignItems: "center",
        columnGap: 2,
        rowGap: 1.5,
        py: 3,
        borderBottom: 1,
        borderColor: "divider",
        gridTemplateColumns: { xs: "80px minmax(0, 1fr) auto", lg: "104px minmax(0, 1fr) 152px 128px 44px" },
        gridTemplateAreas: {
          xs: '"photo info remove" "count count total"',
          lg: '"photo info count total remove"',
        },
      }}
    >
      <FoodImage src={productImage} alt={productName} sx={{ gridArea: "photo", aspectRatio: "1", borderRadius: 3 }} />
      <Box sx={{ gridArea: "info", overflowWrap: "anywhere" }}>
        <Typography variant="h6" component="h2">{productName}</Typography>
        {description && <Typography variant="body2" color="text.secondary">Орц: {description}</Typography>}
        <Typography variant="body2" sx={{ mt: 0.5 }}>Үнэ: {money(price)}</Typography>
      </Box>
      <Box sx={{ gridArea: "count" }}>
        <Stepper id={id} name={productName} count={count} />
      </Box>
      <Typography sx={{ gridArea: "total", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>
        Дүн: {money(count * price)}
      </Typography>
      <IconButton
        aria-label={`${productName}: захиалгаас хасах`}
        onClick={() => updateCartItemCount(0, id)}
        sx={{ gridArea: "remove", alignSelf: { xs: "start", lg: "center" } }}
      >
        <DeleteOutlineIcon />
      </IconButton>
    </Box>
  );
};

export const CartView = ({ children }) => {
  const { cartProducts: items, getTotalCartAmount, someRemoved, dismissRemoved } = useContext(ShopContext);

  return (
    <Page title="Таны захиалга">
      {someRemoved && (
        <Alert severity="info" onClose={dismissRemoved} closeText="Хаах" sx={{ mb: 3 }}>
          Цэснээс хасагдсан эсвэл дууссан хоолыг таны сагснаас авлаа.
        </Alert>
      )}
      {items.length === 0 ? <EmptyCart /> : (
        <Box
          sx={{
            display: "grid",
            gap: { xs: 4, md: 5 },
            alignItems: "start",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 320px" },
          }}
        >
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderTop: 1, borderColor: "divider" }}>
            {items.map((product) => <CartItem key={product.id} data={product} />)}
          </Box>
          <Paper component="aside" aria-label="Захиалгын дүн" sx={{ p: 3, borderRadius: 5, position: { md: "sticky" }, top: { md: 100 } }}>
            <Typography variant="h3" component="p" aria-live="polite">
              Нийт төлбөр: {money(getTotalCartAmount())}
            </Typography>
            {children && <Stack spacing={1.5} sx={{ mt: 3 }}>{children}</Stack>}
          </Paper>
        </Box>
      )}
    </Page>
  );
};
