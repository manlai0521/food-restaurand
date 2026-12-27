import React from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { CssBaseline, ThemeProvider } from "@mui/material";
import "@fontsource/fira-sans-extra-condensed/700.css";
import "@fontsource/golos-text/400.css";
import "@fontsource/golos-text/600.css";
import theme from "./theme";
import { AuthProvider } from "./context/auth-context";
import { ShopContextProvider } from "./context/shop-context";
import AdminLayout from "./ui/AdminLayout";
import NeedsServer, { PreviewNotice } from "./ui/NeedsServer";
import NotFound from "./ui/NotFound";
import RequireAdmin from "./ui/RequireAdmin";
import ScrollToTop from "./ui/ScrollToTop";
import WaitForMenu, { SampleMenuNotice } from "./ui/WaitForMenu";
import { Navbar } from "./components/navbar";
import Shop from "./pages/shop/shop";
import Food from "./pages/shop/food";
import Pay from "./pages/pay";
import MyOrders from "./pages/my-orders";
import { Cart } from "./pages/cart/cart";
import { Option } from "./pages/option";
import { Login } from "./pages/login/login";
import Setup from "./pages/login/setup";
import Signup from "./pages/login/signup";
import Home from "./pages/login/Home";
import Visitor from "./pages/login/visitor";
import Card from "./card/card";
import Qpay from "./card/qpay";
import { Adminb } from "./back/Adminb";
import Choose from "./back/choose";
import Create from "./back/Create";
import Feedback from "./back/Feedback";
import Form from "./back/Form";
import Messages from "./back/Messages";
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
          <PreviewNotice />
          <Routes>
            <Route path="/" element={<><SampleMenuNotice /><Shop /></>} />
            <Route path="/products" element={<Navigate to="/" replace />} />
            <Route element={<WaitForMenu />}>
              <Route path="/food/:id" element={<Food />} />
              <Route path="/cart" element={<Cart />} />
            </Route>
            <Route path="/visitor" element={<Visitor />} />
            <Route path="/choose" element={<Choose />} />
            <Route element={<NeedsServer />}>
              <Route element={<WaitForMenu realPrices />}>
                <Route path="/option" element={<Option />} />
                <Route path="/card" element={<Card />} />
                <Route path="/qpay" element={<Qpay />} />
              </Route>
              <Route path="/pay/:id" element={<Pay />} />
              <Route path="/my-orders" element={<MyOrders />} />
              <Route path="/feedback" element={<Feedback />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/setup" element={<Setup />} />
              <Route path="/home" element={<Home />} />
              <Route element={<RequireAdmin />}>
                <Route element={<AdminLayout />}>
                  <Route path="/adminb" element={<Adminb />} />
                  <Route path="/orders" element={<Orders />} />
                  <Route path="/messages" element={<Messages />} />
                  <Route path="/form" element={<Form />} />
                  <Route path="/create" element={<Create />} />
                  <Route path="/read/:id" element={<Read />} />
                  <Route path="/edit/:id" element={<Update />} />
                  <Route path="/piechart" element={<Piechart />} />
                </Route>
                {/* Хуучин хаягууд */}
                <Route path="/admin" element={<Navigate to="/adminb" replace />} />
                <Route path="/new" element={<Navigate to="/adminb" replace />} />
                <Route path="/product12" element={<Navigate to="/form" replace />} />
                <Route path="/cart1" element={<Navigate to="/orders" replace />} />
              </Route>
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
