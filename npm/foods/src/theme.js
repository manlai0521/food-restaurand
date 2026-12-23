import { createTheme } from "@mui/material/styles";

// Сайтын анхны ногоон өнгөн дээр суурилсан өнгөний сан.
export const palette = {
  pine: "#16211B", // дэвсгэр
  moss: "#203029", // карт, цонх
  fern: "#344E41", // хүрээ, идэвхгүй товч
  sage: "#A3B18A", // туслах бичиг
  linen: "#F1EEE4", // үндсэн бичиг
  tomato: "#CB3A29", // үндсэн үйлдэл
  herb: "#9CC46B", // сагсанд нэмэх, амжилт
};

const display = '"Noto Serif Display", Georgia, serif';
const body = '"Golos Text", "Segoe UI", Tahoma, sans-serif';

const theme = createTheme({
  palette: {
    mode: "dark",
    background: { default: palette.pine, paper: palette.moss },
    text: { primary: palette.linen, secondary: "#BDC8AB" },
    primary: { main: palette.tomato, contrastText: "#FFFFFF" },
    secondary: { main: palette.herb, contrastText: palette.pine },
    success: { main: palette.herb, contrastText: palette.pine },
    error: { main: "#FF8A78" },
    divider: palette.fern,
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: body,
    h1: { fontFamily: display, fontWeight: 600, fontSize: "clamp(2.5rem, 6vw, 4.5rem)", lineHeight: 1.08, letterSpacing: "-0.01em" },
    h2: { fontFamily: display, fontWeight: 600, fontSize: "clamp(1.9rem, 4vw, 2.75rem)", lineHeight: 1.15 },
    h3: { fontFamily: display, fontWeight: 600, fontSize: "1.5rem", lineHeight: 1.25 },
    h6: { fontWeight: 600, fontSize: "1.0625rem", lineHeight: 1.35 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "html, body, #root": { minHeight: "100%" },
        html: { scrollBehavior: "auto" }, // Expo-гийн загварын "smooth"-ийг болиулна: шинэ хуудас шууд дээрээсээ эхэлнэ
        // Expo-гийн вэб загвар body, #root хоёрыг хэвтээ flex болгодог. Тэгвэл толгой хэсэг, хуудас хоёр зэрэгцэж,
        // хуудас дэлгэцээс гарна.
        "body, #root": { display: "block" },
        "::selection": { background: palette.herb, color: palette.pine },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": { animation: "none !important", transition: "none !important" },
        },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 999, minHeight: 44, paddingInline: 22 } },
    },
    MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
    MuiCard: { defaultProps: { elevation: 0 }, styleOverrides: { root: { borderRadius: 20 } } },
    MuiTextField: { defaultProps: { fullWidth: true, color: "secondary" } },
    MuiLink: { defaultProps: { color: "secondary" } },
  },
});

export default theme;
