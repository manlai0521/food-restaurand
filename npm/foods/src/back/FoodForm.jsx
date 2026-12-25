import React, { useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import UploadIcon from "@mui/icons-material/Upload";
import { API_URL, FOOD_TYPES, foodImageUrl, ONLINE_URL } from "../api";
import shrinkImage from "../shrink-image";
import FoodImage from "../ui/FoodImage";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = (API_URL === ONLINE_URL ? 3 : 5) * 1024 * 1024; // npm/server/images.js-тэй ижил
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;
const EMPTY = { name: "", price: "", description: "", type: FOOD_TYPES[0], image: "" };

function validate({ name, price, type }) {
  const errors = {};
  if (!name.trim()) errors.name = "Хоолны нэрийг оруулна уу.";
  if (String(price).trim() === "") errors.price = "Үнийг тоогоор оруулна уу.";
  else if (!(Number(price) >= 0)) errors.price = "Үнэ 0 эсвэл түүнээс их тоо байх ёстой.";
  if (!type) errors.type = "Хоолны төрлийг жагсаалтаас сонгоно уу.";
  return errors;
}

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

// Хоол нэмэх, засах хоёрын нийтлэг маягт. onSubmit(values) нь Promise буцаана.
export default function FoodForm({ initial = EMPTY, submitLabel, onSubmit }) {
  const fileInput = useRef(null);
  // Хуучин бичлэгийн төрөл жагсаалтад байхгүй бол хоосон үлдээж, дахин сонгуулна.
  const [values, setValues] = useState({ ...initial, type: FOOD_TYPES.includes(initial.type) ? initial.type : "" });
  const [errors, setErrors] = useState({});
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");

  const setField = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const handleInput = ({ target }) => setField(target.name, target.value);

  const handleFile = async ({ target }) => {
    const file = target.files[0];
    target.value = ""; // ижил файлыг дахин сонгох боломжтой байлгана
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, image: "PNG, JPG эсвэл WebP зураг сонгоно уу." }));
      return;
    }
    const tooBig = () => setErrors((prev) => ({ ...prev, image: "Зураг хэт том байна. Багасгаад эсвэл өөр зураг сонгоно уу." }));
    if (file.size > MAX_ORIGINAL_BYTES) {
      tooBig();
      return;
    }
    setReading(true);
    try {
      const ready = await shrinkImage(file);
      if (ready.size > MAX_IMAGE_BYTES) tooBig();
      else setField("image", await readAsDataUrl(ready));
    } catch (err) {
      console.error(err);
      setErrors((prev) => ({ ...prev, image: "Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу." }));
    }
    setReading(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validate(values);
    const firstInvalid = ["name", "price"].find((name) => found[name]);
    setErrors(found);
    setFailure("");
    if (firstInvalid) event.currentTarget.elements.namedItem(firstInvalid).focus();
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        price: Number(values.price),
        description: values.description.trim(),
      });
    } catch (err) {
      console.error(err);
      setFailure(err.response?.data?.message || "Холболтоо шалгаад дахин оролдоно уу.");
      setSaving(false);
    }
  };

  return (
    <Box
      component="form" noValidate autoComplete="off" onSubmit={handleSubmit}
      sx={{ display: "grid", gap: 4, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 320px" }, alignItems: "start" }}
    >
      <Stack spacing={3}>
        <TextField
          label="Хоолны нэр" name="name" required disabled={saving}
          value={values.name} onChange={handleInput}
          error={Boolean(errors.name)} helperText={errors.name}
        />
        <TextField
          label="Үнэ (₮)" name="price" type="number" required disabled={saving}
          value={values.price} onChange={handleInput}
          error={Boolean(errors.price)} helperText={errors.price}
          slotProps={{ htmlInput: { min: 0, step: "any", inputMode: "decimal" } }}
        />
        <TextField
          label="Хоолны орц" name="description" multiline minRows={3} disabled={saving}
          helperText="Таслалаар тусгаарлана. Жишээ нь: Сонгино, үхрийн мах"
          value={values.description} onChange={handleInput}
        />
        <TextField
          label="Хоолны төрөл" name="type" select required disabled={saving}
          value={values.type} onChange={handleInput}
          error={Boolean(errors.type)} helperText={errors.type}
        >
          {FOOD_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
        </TextField>
      </Stack>

      <Box role="group" aria-labelledby="food-image-label">
        <Typography id="food-image-label" variant="h6" component="h2" sx={{ mb: 1.5 }}>Зураг</Typography>
        <FoodImage
          src={foodImageUrl(values.image)}
          alt={values.image ? "Сонгосон зураг" : "Зураг сонгоогүй"}
          sx={{ aspectRatio: "4 / 3", borderRadius: "14px" }}
        />
        <input
          ref={fileInput} type="file" hidden accept={IMAGE_TYPES.join(",")}
          aria-label="Хоолны зураг" onChange={handleFile}
        />
        <Button
          fullWidth variant="outlined" color="secondary" startIcon={<UploadIcon />} sx={{ mt: 2 }}
          disabled={saving || reading} onClick={() => fileInput.current.click()}
        >
          {reading ? "Бэлдэж байна…" : values.image ? "Зураг солих" : "Зураг сонгох"}
        </Button>
        <Typography
          variant="body2" role={errors.image ? "alert" : undefined}
          color={errors.image ? "error" : "text.secondary"} sx={{ mt: 1 }}
        >
          {errors.image || "PNG, JPG эсвэл WebP. Том зургийг өөрөө багасгана."}
        </Typography>
      </Box>

      <Box sx={{ gridColumn: "1 / -1" }}>
        {failure && (
          <Alert severity="error" sx={{ mb: 3 }}>
            Хадгалж чадсангүй. Оруулсан мэдээлэл хэвээр байна. {failure}
          </Alert>
        )}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <Button type="submit" variant="contained" size="large" disabled={saving || reading}>
            {saving ? "Хадгалж байна…" : submitLabel}
          </Button>
          <Button component={RouterLink} to="/form" color="inherit" disabled={saving}>Болих</Button>
        </Stack>
      </Box>
    </Box>
  );
}
