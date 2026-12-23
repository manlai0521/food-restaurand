import React from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { CssBaseline, ThemeProvider } from "@mui/material";
import "@fontsource/noto-serif-display/600.css";
import "@fontsource/golos-text/400.css";
import "@fontsource/golos-text/600.css";
import theme from "./theme";
import { AuthProvider } from "./context/auth-context";
import { ShopContextProvider } from "./context/shop-context";
import NotFound from "./ui/NotFound";
import RequireAdmin from "./ui/RequireAdmin";
import ScrollToTop from "./ui/ScrollToTop";
import WaitForMenu from "./ui/WaitForMenu";
import { Navbar } from "./components/navbar";
import Shop from "./pages/shop/shop";
import Product12 from "./pages/shop/product12";
import { Cart } from "./pages/cart/cart";
import { Option } from "./pages/option";
import { Login } from "./pages/login/login";
import Signup from "./pages/login/signup";
import Home from "./pages/login/Home";
import Admin from "./pages/login/Admin";
import Visitor from "./pages/login/visitor";
import Card from "./card/card";
import Qpay from "./card/qpay";
import { Adminb } from "./back/Adminb";
import Choose from "./back/choose";
import Create from "./back/Create";
import Feedback from "./back/Feedback";
import Form from "./back/Form";
import New from "./back/New";
import Orders from "./back/Orders";
import Piechart from "./back/Piechart";
import Read from "./back/Read";
import Update from "./back/Update";

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
      <ShopContextProvider>
        <Router>
          <ScrollToTop />
          <Navbar />
          <Routes>
            <Route path="/" element={<Shop />} />
            <Route path="/products" element={<Navigate to="/" replace />} />
            <Route element={<WaitForMenu />}>
              <Route path="/cart" element={<Cart />} />
              <Route path="/option" element={<Option />} />
              <Route path="/card" element={<Card />} />
              <Route path="/qpay" element={<Qpay />} />
            </Route>
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/home" element={<Home />} />
            <Route path="/visitor" element={<Visitor />} />
            <Route path="/choose" element={<Choose />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<Admin />} />
              <Route path="/adminb" element={<Adminb />} />
              <Route path="/new" element={<New />} />
              <Route path="/form" element={<Form />} />
              <Route path="/product12" element={<Product12 />} />
              <Route path="/create" element={<Create />} />
              <Route path="/read/:id" element={<Read />} />
              <Route path="/edit/:id" element={<Update />} />
              <Route path="/piechart" element={<Piechart />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/cart1" element={<Navigate to="/orders" replace />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
      </ShopContextProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
