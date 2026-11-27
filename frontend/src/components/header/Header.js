import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiShoppingCart, FiUser, FiX, FiLogOut } from "react-icons/fi";
import logo from "../../assets/logo.png";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import CartDrawer from "../cart/CartDrawer";
import "./Header.css";

// En producción define REACT_APP_API_URL en el archivo .env (ej: https://api.tudominio.com)
const API_URL = process.env.REACT_APP_API_URL || "https://mestizo-api.onrender.com";

const BASE = `${API_URL}/usuario`;

const API_CATEGORIAS = `${API_URL}/api/categorias/`;

// ── Modal Login / Recuperación ───────────────────────────────
function LoginModal({ onClose, onLoginSuccess }) {
  const { login } = useAuth();

  const [paso, setPaso] = useState("login");

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nuevaContrasena, setNuevaContrasena] = useState("");
  const [confirmar, setConfirmar] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const reset = () => {
    setError(""); setInfo("");
    setCodigo(""); setNuevaContrasena(""); setConfirmar("");
  };

  const handleLogin = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      await login(correo, contrasena);
      onLoginSuccess();
    } catch (err) {
      setError(err.message || "Error al iniciar sesión.");
    } finally { setLoading(false); }
  };

  const handleEnviarCodigo = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const res = await fetch(`${BASE}/auth/enviar-codigo/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Error al enviar el código."); return; }
      setInfo("Si el correo está registrado, recibirás un código en tu bandeja.");
      setPaso("codigo");
    } catch { setError("No se pudo conectar con el servidor."); }
    finally { setLoading(false); }
  };

  const handleVerificarCodigo = (e) => {
    e.preventDefault(); setError("");
    if (codigo.length !== 6) { setError("El código debe tener 6 dígitos."); return; }
    setInfo(""); setPaso("nueva");
  };

  const handleNuevaContrasena = async (e) => {
    e.preventDefault(); setError("");
    if (nuevaContrasena.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    if (nuevaContrasena !== confirmar) { setError("Las contraseñas no coinciden."); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/auth/resetear-contrasena/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, codigo, nueva_contrasena: nuevaContrasena }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Error al cambiar la contraseña."); return; }
      setInfo("¡Contraseña actualizada! Ya puedes iniciar sesión.");
      reset(); setPaso("login");
    } catch { setError("No se pudo conectar con el servidor."); }
    finally { setLoading(false); }
  };

  const titulos = {
    login: { h2: "Iniciar sesión", sub: "Accede a tu cuenta" },
    enviar: { h2: "Recuperar contraseña", sub: "Te enviaremos un código a tu correo" },
    codigo: { h2: "Ingresa el código", sub: `Código enviado a ${correo}` },
    nueva: { h2: "Nueva contraseña", sub: "Elige una contraseña segura" },
  };

  return (
    <div className="login-overlay" onClick={onClose}>
      <div className="login-modal" onClick={(e) => e.stopPropagation()}>
        <button className="login-close" onClick={onClose}><FiX /></button>

        <div className="login-header">
          <div className="login-avatar-icon"><FiUser /></div>
          <h2>{titulos[paso].h2}</h2>
          <p>{titulos[paso].sub}</p>
        </div>

        {error && <p className="login-error">{error}</p>}
        {info && <p className="login-info">{info}</p>}

        {paso === "login" && (
          <form className="login-form" onSubmit={handleLogin}>
            <div className="login-field">
              <label>Correo electrónico</label>
              <input type="email" placeholder="tucorreo@ejemplo.com"
                value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
            </div>
            <div className="login-field">
              <label>Contraseña</label>
              <input type="password" placeholder="••••••••"
                value={contrasena} onChange={(e) => setContrasena(e.target.value)} required />
            </div>
            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Entrando…" : "Iniciar sesión"}
            </button>
            <button type="button" className="login-forgot"
              onClick={() => { reset(); setPaso("enviar"); }}>
              ¿Olvidaste tu contraseña?
            </button>
          </form>
        )}

        {paso === "enviar" && (
          <form className="login-form" onSubmit={handleEnviarCodigo}>
            <div className="login-field">
              <label>Correo electrónico</label>
              <input type="email" placeholder="tucorreo@ejemplo.com"
                value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
            </div>
            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Enviando…" : "Enviar código"}
            </button>
            <button type="button" className="login-forgot"
              onClick={() => { reset(); setPaso("login"); }}>
              ← Volver al inicio de sesión
            </button>
          </form>
        )}

        {paso === "codigo" && (
          <form className="login-form" onSubmit={handleVerificarCodigo}>
            <div className="login-field">
              <label>Código de 6 dígitos</label>
              <input type="text" placeholder="123456" maxLength={6}
                value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                required autoFocus
                style={{ letterSpacing: "0.3em", fontSize: 20, textAlign: "center" }} />
            </div>
            <button type="submit" className="login-submit">
              Verificar código
            </button>
            <button type="button" className="login-forgot"
              onClick={() => { reset(); setPaso("enviar"); }}>
              ¿No recibiste el código? Reenviar
            </button>
          </form>
        )}

        {paso === "nueva" && (
          <form className="login-form" onSubmit={handleNuevaContrasena}>
            <div className="login-field">
              <label>Nueva contraseña</label>
              <input type="password" placeholder="Mínimo 8 caracteres"
                value={nuevaContrasena} onChange={(e) => setNuevaContrasena(e.target.value)}
                required autoFocus />
            </div>
            <div className="login-field">
              <label>Confirmar contraseña</label>
              <input type="password" placeholder="Repite la contraseña"
                value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required />
            </div>
            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Guardando…" : "Cambiar contraseña"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// ── Dropdown usuario logueado ────────────────────────────────
function UserDropdown({ user, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(); onClose(); navigate("/landing");
  };

  return (
    <div className="user-dropdown">
      <div className="user-dropdown-info">
        <span className="user-dropdown-name">{user.nombre}</span>
        <span className="user-dropdown-email">{user.correo}</span>
      </div>
      <hr className="user-dropdown-divider" />
      {(user.is_staff || user.is_superuser) && (
        <button className="user-dropdown-admin"
          onClick={() => { navigate("/admin"); onClose(); }}>
          ⚙ Panel de administración
        </button>
      )}
      <button className="user-dropdown-logout" onClick={handleLogout}>
        <FiLogOut /> Cerrar sesión
      </button>
    </div>
  );
}

// ── Dropdown Categorías ──────────────────────────────────────
function CategoriasDropdown({ navigate, onClose }) {
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(API_CATEGORIAS)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
        return data;
      })
      .then((data) => {
        console.log("Categorías API:", data);
        // Acepta tanto un array directo como la respuesta paginada de DRF ({ results: [...] })
        const lista = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : [];
        setCategorias(lista);
      })
      .catch((err) => {
        console.error("Error cargando categorías:", err);
        setCategorias([]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="cat-dropdown">
      <div className="cat-dropdown-eyebrow">Colecciones</div>
      <ul className="cat-dropdown-list">
        {loading && (
          <li className="cat-dropdown-item" style={{ opacity: 1 }}>
            <span className="cat-dropdown-label" style={{ padding: "11px 16px", display: "block", color: "#555" }}>
              Cargando…
            </span>
          </li>
        )}
        {!loading && categorias.length === 0 && (
          <li className="cat-dropdown-item" style={{ opacity: 1 }}>
            <span className="cat-dropdown-label" style={{ padding: "11px 16px", display: "block", color: "#555" }}>
              No hay categorías
            </span>
          </li>
        )}
        {!loading && categorias.map(({ id, nombre }, i) => (
          <li key={id} className="cat-dropdown-item" style={{ animationDelay: `${i * 40}ms` }}>
            <button
              className="cat-dropdown-btn"
              onClick={() => { navigate(`/productos?categoria=${encodeURIComponent(nombre)}`); onClose(); }}
            >
              <span className="cat-dropdown-label">{nombre}</span>
              <svg className="cat-dropdown-arrow" viewBox="0 0 16 16" fill="none">
                <path d="M3 13L13 3M13 3H6M13 3V10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <div className="cat-dropdown-footer">
        <button
          className="cat-dropdown-all"
          onClick={() => { navigate("/productos"); onClose(); }}
        >
          Ver todos los productos
        </button>
      </div>
    </div>
  );
}

// ── Header ───────────────────────────────────────────────────
export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const catTimeoutRef = useRef(null);

  const { cart } = useCart();
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const totalItems = cart.reduce((acc, item) => acc + item.cantidad, 0);

  const handleLoginSuccess = () => {
    setLoginOpen(false);
    const stored = JSON.parse(localStorage.getItem("auth_user") || "{}");
    if (stored.is_staff || stored.is_superuser) navigate("/admin");
  };

  const openCat = () => {
    clearTimeout(catTimeoutRef.current);
    setCatOpen(true);
  };

  const closeCat = () => {
    catTimeoutRef.current = setTimeout(() => setCatOpen(false), 120);
  };

  return (
    <>
      <header className="header">
        <nav className="nav-container">

          <div className="logo-mobile">
            <img src={logo} alt="Mestizo Mob" />
          </div>

          {/* LINKS */}
          <div className={`nav-links ${menuOpen ? "open" : ""}`}>
            <Link to="/landing" onClick={() => setMenuOpen(false)}>INICIO</Link>

            {/* PRODUCTOS con dropdown */}
            <div
              className="nav-productos-wrap"
              onMouseEnter={openCat}
              onMouseLeave={closeCat}
            >
              <Link
                to="/productos"
                className="nav-productos-link"
                onClick={() => setMenuOpen(false)}
              >
                PRODUCTOS
                <svg className="nav-chevron" viewBox="0 0 12 8" fill="none">
                  <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>

              {catOpen && (
                <CategoriasDropdown
                  navigate={navigate}
                  onClose={() => { setCatOpen(false); setMenuOpen(false); }}
                />
              )}
            </div>

            <Link to="/cita" onClick={() => setMenuOpen(false)}>AGENDA UNA CITA</Link>
            <Link to="/personaliza" onClick={() => setMenuOpen(false)}>PERSONALIZA</Link>
          </div>

          {/* RIGHT SECTION */}
          <div className="right-section">

            <div className="user-container">
              <button className="user-btn"
                onClick={() => { if (isLoggedIn) setUserDropOpen((o) => !o); else setLoginOpen(true); }}
                title={isLoggedIn ? user.nombre : "Iniciar sesión"}>
                <FiUser className="user-icon" />
                {isLoggedIn && <span className="user-dot" />}
              </button>
              {isLoggedIn && userDropOpen && (
                <UserDropdown user={user} onClose={() => setUserDropOpen(false)} />
              )}
            </div>

            <div className="cart-container" onClick={() => setCartOpen(true)}>
              <FiShoppingCart className="cart-icon" />
              {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
            </div>

            <div className={`hamburger ${menuOpen ? "active" : ""}`}
              onClick={() => setMenuOpen(!menuOpen)}>
              <span /><span /><span />
            </div>

            <div className="logo-desktop">
              <img src={logo} alt="Mestizo Mob" />
            </div>

          </div>
        </nav>
      </header>

      <CartDrawer isOpen={cartOpen} close={() => setCartOpen(false)} />
      {loginOpen && (
        <LoginModal onClose={() => setLoginOpen(false)} onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}