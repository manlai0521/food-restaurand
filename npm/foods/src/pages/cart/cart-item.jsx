import React, { useContext, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, IconButton, Paper, Stack, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { MAX_COUNT } from "../../context/saved-cart";
import { ShopContext } from "../../context/shop-context";
import FoodImage from "../../ui/FoodImage";
import Page from "../../ui/Page";

export const EmptyCart = () => (
  <Stack spacing={3} sx={{ py: { xs: 4, md: 8 }, alignItems: "flex-start" }}>
    <Typography variant="h3" component="p">Захиалга хоосон байна</Typography>
    <Button component={RouterLink} to="/" variant="contained">Цэс үзэх</Button>
  </Stack>
);

const Stepper = ({ id, name, count }) => {
  const { addToCart, removeFromCart, updateCartItemCount } = useContext(ShopContext);
  // Бичиж байх үеийн утга. null бол сагсны тоог харуулна.
  const [draft, setDraft] = useState(null);

  const commit = () => {
    if (draft) updateCartItemCount(draft, id);
    setDraft(null);
  };

  return (
    <Stack direction="row" sx={{ alignItems: "center" }}>
      <IconButton aria-label={`${name}: нэгийг хасах`} onClick={() => removeFromCart(id)}>
        <RemoveIcon />
      </IconButton>
      <TextField
        size="small"
        value={draft ?? count}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 2))}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
        slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off", "aria-label": `${name}: тоо ширхэг` } }}
        sx={{ width: 56, "& input": { textAlign: "center", px: 0.5 } }}
      />
      <IconButton aria-label={`${name}: нэгийг нэмэх`} disabled={count >= MAX_COUNT} onClick={() => addToCart(id)}>
        <AddIcon />
      </IconButton>
    </Stack>
  );
};

export const CartItem = ({ data, readOnly = false }) => {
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
        gridTemplateColumns: { xs: "80px minmax(0, 1fr) auto", lg: "104px minmax(0, 1fr) 152px 88px 44px" },
        gridTemplateAreas: {
          xs: '"photo info remove" "count count total"',
          lg: '"photo info count total remove"',
        },
      }}
    >
      <FoodImage src={productImage} alt={productName} sx={{ gridArea: "photo", aspectRatio: "1", borderRadius: 3 }} />
      <Box sx={{ gridArea: "info", overflowWrap: "anywhere" }}>
        <Typography variant="h6" component="h2">{productName}</Typography>
        <Typography variant="body2" color="text.secondary">Орц: {description}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>Үнэ: {price}</Typography>
      </Box>
      <Box sx={{ gridArea: "count" }}>
        {readOnly
          ? <Typography>Тоо: {count}</Typography>
          : <Stepper id={id} name={productName} count={count} />}
      </Box>
      <Typography sx={{ gridArea: "total", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>
        Дүн: {count * price}
      </Typography>
      {!readOnly && (
        <IconButton
          aria-label={`${productName}: захиалгаас хасах`}
          onClick={() => updateCartItemCount(0, id)}
          sx={{ gridArea: "remove", alignSelf: { xs: "start", lg: "center" } }}
        >
          <DeleteOutlineIcon />
        </IconButton>
      )}
    </Box>
  );
};

// Захиалагч (cart) ба ажилтны (cart1) хуудсанд хоёуланд нь ашиглана.
export const CartView = ({ readOnly = false, children }) => {
  const { cartProducts: items, getTotalCartAmount, someRemoved, dismissRemoved } = useContext(ShopContext);

  return (
    <Page title="Таны захиалга">
      {someRemoved && (
        <Alert severity="info" onClose={dismissRemoved} closeText="Хаах" sx={{ mb: 3 }}>
          Цэснээс хасагдсан хоолыг таны сагснаас авлаа.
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
            {items.map((product) => <CartItem key={product.id} data={product} readOnly={readOnly} />)}
          </Box>
          <Paper component="aside" aria-label="Захиалгын дүн" sx={{ p: 3, borderRadius: 5, position: { md: "sticky" }, top: { md: 100 } }}>
            <Typography variant="h3" component="p" aria-live="polite">
              Нийт төлбөр: {getTotalCartAmount()}
            </Typography>
            {children && <Stack spacing={1.5} sx={{ mt: 3 }}>{children}</Stack>}
          </Paper>
        </Box>
      )}
    </Page>
  );
};
