import { createTheme } from "@mui/material/styles";

// Цагаан паалантай, хөх хүрээтэй таваг: цагаан дэвсгэр, хадаган хөх. Гал улбар шар нь зөвхөн захиалах үйлдэлд.
export const palette = {
  enamel: "#FFFFFF", // дэвсгэр
  glaze: "#F1F5FC", // хэсэг, талбарын дэвсгэр
  rim: "#1746A2", // тавагны хүрээ, холбоос, нүүрний дэвсгэр
  mist: "#C9D8F5", // хөх дээрх туслах бичиг, шугам
  ember: "#FF6B2C", // үндсэн үйлдэл
  ink: "#0E1B3D", // бичиг
};

// Гарчгийн фонт ө, ү-тэй байх ёстой. ₮ энэ фонтод байхгүй тул Golos Text-ээс авна.
const display = '"Fira Sans Extra Condensed", "Heading Fallback", "Golos Text", sans-serif';
const body = '"Golos Text", "Segoe UI", Tahoma, sans-serif';
const heading = { fontFamily: display, fontWeight: 700, letterSpacing: "0" };

const theme = createTheme({
  palette: {
    mode: "light",
    background: { default: palette.enamel, paper: palette.glaze },
    text: { primary: palette.ink, secondary: "#4A5878" },
    primary: { main: palette.ember, dark: "#F2570F", contrastText: palette.ink },
    secondary: { main: palette.rim, dark: "#103580", contrastText: "#FFFFFF" },
    info: { main: palette.rim },
    success: { main: "#1E7B45", contrastText: "#FFFFFF" },
    error: { main: "#C0261C" },
    divider: "#D3DDEF",
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: body,
    h1: { ...heading, fontSize: "clamp(2.5rem, 7.2vw, 5.75rem)", lineHeight: 1 },
    h2: { ...heading, fontSize: "clamp(2.125rem, 4.4vw, 3rem)", lineHeight: 1.05 },
    h3: { ...heading, fontSize: "1.625rem", lineHeight: 1.15 },
    h6: { fontWeight: 600, fontSize: "1.0625rem", lineHeight: 1.3 },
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
        "::selection": { background: palette.rim, color: palette.enamel },
        "a:focus-visible, button:focus-visible, [tabindex]:focus-visible": { outline: `3px solid ${palette.ember}`, outlineOffset: 2 },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": { animation: "none !important", transition: "none !important" },
        },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 44, paddingInline: 20 }, sizeLarge: { minHeight: 52, paddingInline: 26 } },
    },
    MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
    MuiCard: { defaultProps: { elevation: 0 }, styleOverrides: { root: { borderRadius: 14 } } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: palette.enamel } } },
    MuiTab: { styleOverrides: { root: { opacity: 1, color: "#4A5878", "&.Mui-selected": { color: palette.ink } } } },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none", fontWeight: 600, color: palette.ink,
          "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: palette.rim, color: palette.enamel },
        },
      },
    },
    MuiTextField: { defaultProps: { fullWidth: true, color: "secondary" } },
    MuiLink: { defaultProps: { color: "secondary" } },
  },
});

export default theme;
