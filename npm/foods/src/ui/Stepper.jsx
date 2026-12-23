import React, { useContext, useState } from "react";
import { Button, IconButton, Stack, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { MAX_COUNT } from "../context/saved-cart";
import { ShopContext } from "../context/shop-context";

export function Stepper({ id, name, count, autoFocus = false, sx }) {
  const { addToCart, removeFromCart, updateCartItemCount } = useContext(ShopContext);
  // Бичиж байх үеийн утга. null бол сагсны тоог харуулна.
  const [draft, setDraft] = useState(null);

  const commit = () => {
    if (draft) updateCartItemCount(draft, id);
    setDraft(null);
  };

  return (
    <Stack direction="row" sx={{ alignItems: "center", ...sx }}>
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
      <IconButton
        aria-label={`${name}: нэгийг нэмэх`} disabled={count >= MAX_COUNT} autoFocus={autoFocus}
        onClick={() => addToCart(id)}
      >
        <AddIcon />
      </IconButton>
    </Stack>
  );
}

// Сагсанд байхгүй бол товч, байгаа бол тоог нь өөрчлөх хэсэг.
export function AddToCart({ id, name, sx }) {
  const { addToCart, cartItems } = useContext(ShopContext);
  const [used, setUsed] = useState(false); // товч солигдоход гарын фокусыг алдахгүй
  const count = cartItems[id] || 0;

  if (count > 0) {
    return <Stepper id={id} name={name} count={count} autoFocus={used} sx={{ justifyContent: "space-between", minHeight: 44, ...sx }} />;
  }
  return (
    <Button
      variant="contained" color="secondary" startIcon={<AddIcon />} autoFocus={used} sx={sx}
      aria-label={`Сагсанд нэмэх, ${name}`} onClick={() => { setUsed(true); addToCart(id); }}
    >
      Сагсанд нэмэх
    </Button>
  );
}
