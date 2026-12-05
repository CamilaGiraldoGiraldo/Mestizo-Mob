import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  Navigate,
  Link,
} from "react-router-dom";

import Header from "./components/header/Header";
import Landing from "./components/landing/landing";
import ProductoList from "./components/productoList/ProductoList";
import DetalleProducto from "./components/Detalleproduct/DetalleProducto";
import Intro from "./components/Intro/Intro";
import CartToast from "./components/ui/CartToast";
import AgendarCita from "./components/citas/AgendarCita";
import PanelAdmin from "./components/paneladmin/PanelAdmin";
import Checkout from "./components/checkout/Checkout";

import { CartProvider, useCart } from "./context/CartContext";
import { AuthProvider, useAuth } from "./context/AuthContext";

import "./App.css";

// ── Ruta protegida: solo entra si es staff o superuser ───────
function RutaAdmin({ children }) {
  const { user, isLoggedIn } = useAuth();

  if (!isLoggedIn) return <Navigate to="/landing" replace />;
  if (!user.is_staff && !user.is_superuser) return <Navigate to="/landing" replace />;

  return children;
}

// ── Al cambiar de página vuelve arriba ───────────────────────
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NoEncontrado() {
  return (
    <div className="not-found page-enter">
      <span className="not-found-code">404</span>
      <h1>Esta página no existe</h1>
      <p>Puede que el enlace haya cambiado. Te invitamos a seguir explorando nuestras piezas.</p>
      <div className="not-found-actions">
        <Link to="/landing" className="nf-btn nf-btn--ghost">Ir al inicio</Link>
        <Link to="/productos" className="nf-btn">Ver productos</Link>
      </div>
    </div>
  );
}

// Envuelve las páginas internas con el contenedor y la animación de entrada
const Pagina = ({ children, ancho = true }) => (
  <main className={`${ancho ? "main-content" : ""} page-enter`}>{children}</main>
);

function AppContent() {
  const { toast, openCart } = useCart();
  const location = useLocation();

  const hideHeader = location.pathname === "/" || location.pathname === "/admin";

  return (
    <>
      <ScrollToTop />
      <CartToast
        visible={toast.visible}
        productName={toast.productName}
        imagen={toast.imagen}
        onClick={openCart}
      />

      {!hideHeader && <Header />}

      <Routes>
        <Route path="/" element={<Intro />} />
        <Route path="/landing" element={<div className="page-enter"><Landing /></div>} />
        <Route path="/productos" element={<Pagina><ProductoList /></Pagina>} />
        <Route path="/producto/:id" element={<Pagina><DetalleProducto /></Pagina>} />
        <Route path="/cita" element={<Pagina><AgendarCita /></Pagina>} />
        <Route
          path="/personaliza"
          element={
            <Pagina>
              <AgendarCita
                titulo="Personaliza tu pieza"
                subtitulo="Cuéntanos tu idea —medidas, materiales, colores— y agendamos una asesoría para diseñarla contigo."
              />
            </Pagina>
          }
        />
        <Route path="/checkout" element={<Pagina><Checkout /></Pagina>} />

        {/* Panel admin — solo staff/superuser */}
        <Route
          path="/admin"
          element={
            <RutaAdmin>
              <PanelAdmin />
            </RutaAdmin>
          }
        />

        <Route path="*" element={<NoEncontrado />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <AppContent />
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
