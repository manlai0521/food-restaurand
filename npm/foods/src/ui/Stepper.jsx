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
    <Stack direction="row" sx={{ alignItems: "center", width: "fit-content", bgcolor: "background.paper", borderRadius: 999, ...sx }}>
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
        sx={{ width: 40, "& input": { textAlign: "center", px: 0, fontWeight: 600 }, "& .MuiOutlinedInput-root": { bgcolor: "transparent" }, "& .MuiOutlinedInput-root:not(.Mui-focused) fieldset": { borderColor: "transparent" } }}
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

// compact: цэсийн мөрөнд зөвхөн нэмэх тэмдэгтэй дугуй товч.
// Сагсанд байхгүй бол товч, байгаа бол тоог нь өөрчлөх хэсэг.
export function AddToCart({ id, name, compact = false, sx }) {
  const { addToCart, cartItems } = useContext(ShopContext);
  const [used, setUsed] = useState(false); // товч солигдоход гарын фокусыг алдахгүй
  const count = cartItems[id] || 0;

  if (count > 0) {
    return <Stepper id={id} name={name} count={count} autoFocus={used} sx={{ justifyContent: "space-between", minHeight: 44, ...sx }} />;
  }
  const action = { autoFocus: used, "aria-label": `Сагсанд нэмэх, ${name}`, onClick: () => { setUsed(true); addToCart(id); } };
  if (compact) {
    return (
      <IconButton {...action} sx={{ bgcolor: "primary.main", color: "primary.contrastText", "&:hover": { bgcolor: "primary.dark" }, ...sx }}>
        <AddIcon />
      </IconButton>
    );
  }
  return (
    <Button
      variant="contained" startIcon={<AddIcon />} sx={sx} {...action}
    >
      Сагсанд нэмэх
    </Button>
  );
}
