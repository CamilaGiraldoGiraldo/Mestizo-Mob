import { useState, useRef, useEffect, useCallback } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FiShoppingCart, FiUser, FiX, FiLogOut, FiEye, FiEyeOff, FiSettings } from "react-icons/fi";
import logo from "../../assets/logo.png";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { API, AUTH, fetchJSON, toList } from "../../config";
import CartDrawer from "../cart/CartDrawer";
import "./Header.css";

// Caché de categorías para no pedirlas cada vez que se abre el menú
let categoriasCache = null;

// ── Campo de contraseña con botón ver/ocultar ────────────────
function PasswordInput({ value, onChange, placeholder, autoFocus, autoComplete = "current-password" }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="login-pass">
      <input
        type={ver ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required
        autoFocus={autoFocus}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        className="login-pass-toggle"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
        tabIndex={-1}
      >
        {ver ? <FiEyeOff /> : <FiEye />}
      </button>
    </div>
  );
}

// ── Modal Login / Recuperación / Contraseña temporal ─────────
function LoginModal({ onClose, onLoginSuccess }) {
  const { login, setSession } = useAuth();

  const [paso, setPaso] = useState("login");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nuevaContrasena, setNuevaContrasena] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [tempToken, setTempToken] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
    };
  }, [onClose]);

  const ir = (nuevo) => {
    setError(""); setInfo("");
    setCodigo(""); setNuevaContrasena(""); setConfirmar("");
    setPaso(nuevo);
  };

  const handleLogin = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const data = await login(correo, contrasena);
      if (data.debe_cambiar_contrasena) {
        setTempToken(data.token);
        setInfo("Estás usando una contraseña temporal. Crea una nueva para continuar.");
        setPaso("temporal");
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err) {
      setError(err.message || "Error al iniciar sesión.");
    } finally { setLoading(false); }
  };

  const handleCambiarTemporal = async (e) => {
    e.preventDefault(); setError("");
    if (nuevaContrasena.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    if (nuevaContrasena !== confirmar) { setError("Las contraseñas no coinciden."); return; }
    setLoading(true);
    try {
      const data = await fetchJSON(`${AUTH}/cambiar-contrasena/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Token ${tempToken}` },
        body: JSON.stringify({ nueva_contrasena: nuevaContrasena, confirmar_contrasena: confirmar }),
      });
      setSession({ token: data.token, user: data.user });
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally { setLoading(false); }
  };

  const handleEnviarCodigo = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      await fetchJSON(`${AUTH}/enviar-codigo/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: correo.trim() }),
      });
      setPaso("codigo");
      setInfo("Si el correo está registrado, recibirás un código en tu bandeja (revisa también spam).");
    } catch (err) { setError(err.message); }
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
      await fetchJSON(`${AUTH}/resetear-contrasena/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: correo.trim(), codigo, nueva_contrasena: nuevaContrasena }),
      });
      ir("login");
      setContrasena("");
      setInfo("¡Contraseña actualizada! Ya puedes iniciar sesión.");
    } catch (err) {
      setError(err.message);
      if (/inválido|expirado/i.test(err.message)) setPaso("codigo");
    } finally { setLoading(false); }
  };

  const titulos = {
    login: { h2: "Iniciar sesión", sub: "Accede a tu cuenta" },
    temporal: { h2: "Crea tu contraseña", sub: "Solo te tomará un momento" },
    enviar: { h2: "Recuperar contraseña", sub: "Te enviaremos un código a tu correo" },
    codigo: { h2: "Ingresa el código", sub: `Código enviado a ${correo}` },
    nueva: { h2: "Nueva contraseña", sub: "Elige una contraseña segura" },
  };

  const Boton = ({ children, cargando }) => (
    <button type="submit" className="login-submit" disabled={loading}>
      {loading ? <><span className="spinner" />{cargando}</> : children}
    </button>
  );

  return (
    <div className="login-overlay" onMouseDown={onClose}>
      <div
        className="login-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="login-close" onClick={onClose} aria-label="Cerrar"><FiX /></button>

        <div className="login-header" key={paso}>
          <div className="login-avatar-icon"><FiUser /></div>
          <h2 id="login-title">{titulos[paso].h2}</h2>
          <p>{titulos[paso].sub}</p>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}
        {info && <p className="login-info">{info}</p>}

        <div className="login-step" key={`step-${paso}`}>
          {paso === "login" && (
            <form className="login-form" onSubmit={handleLogin}>
              <div className="login-field">
                <label>Correo electrónico</label>
                <input type="email" placeholder="tucorreo@ejemplo.com" autoComplete="email"
                  value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
              </div>
              <div className="login-field">
                <label>Contraseña</label>
                <PasswordInput value={contrasena} placeholder="••••••••"
                  onChange={(e) => setContrasena(e.target.value)} />
              </div>
              <Boton cargando="Entrando…">Iniciar sesión</Boton>
              <button type="button" className="login-forgot" onClick={() => ir("enviar")}>
                ¿Olvidaste tu contraseña?
              </button>
            </form>
          )}

          {(paso === "temporal" || paso === "nueva") && (
            <form className="login-form" onSubmit={paso === "temporal" ? handleCambiarTemporal : handleNuevaContrasena}>
              <div className="login-field">
                <label>Nueva contraseña</label>
                <PasswordInput value={nuevaContrasena} placeholder="Mínimo 8 caracteres" autoFocus
                  autoComplete="new-password" onChange={(e) => setNuevaContrasena(e.target.value)} />
              </div>
              <div className="login-field">
                <label>Confirmar contraseña</label>
                <PasswordInput value={confirmar} placeholder="Repite la contraseña"
                  autoComplete="new-password" onChange={(e) => setConfirmar(e.target.value)} />
              </div>
              <div className={`login-strength s${Math.min(4, Math.floor(nuevaContrasena.length / 3))}`}>
                <span /><span /><span /><span />
              </div>
              <Boton cargando="Guardando…">Guardar contraseña</Boton>
            </form>
          )}

          {paso === "enviar" && (
            <form className="login-form" onSubmit={handleEnviarCodigo}>
              <div className="login-field">
                <label>Correo electrónico</label>
                <input type="email" placeholder="tucorreo@ejemplo.com" autoComplete="email"
                  value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
              </div>
              <Boton cargando="Enviando…">Enviar código</Boton>
              <button type="button" className="login-forgot" onClick={() => ir("login")}>
                ← Volver al inicio de sesión
              </button>
            </form>
          )}

          {paso === "codigo" && (
            <form className="login-form" onSubmit={handleVerificarCodigo}>
              <div className="login-field">
                <label>Código de 6 dígitos</label>
                <input type="text" inputMode="numeric" autoComplete="one-time-code"
                  placeholder="······" maxLength={6} className="login-code"
                  value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                  required autoFocus />
              </div>
              <button type="submit" className="login-submit">Verificar código</button>
              <button type="button" className="login-forgot" onClick={() => ir("enviar")}>
                ¿No recibiste el código? Reenviar
              </button>
            </form>
          )}
        </div>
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
        <span className="user-dropdown-avatar">{(user.nombre || "?").charAt(0).toUpperCase()}</span>
        <div>
          <span className="user-dropdown-name">{user.nombre} {user.primerApellido}</span>
          <span className="user-dropdown-email">{user.correo}</span>
        </div>
      </div>
      <hr className="user-dropdown-divider" />
      {(user.is_staff || user.is_superuser) && (
        <button className="user-dropdown-admin"
          onClick={() => { navigate("/admin"); onClose(); }}>
          <FiSettings /> <span>Panel de administración</span>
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
  const [categorias, setCategorias] = useState(categoriasCache || []);
  const [loading, setLoading] = useState(!categoriasCache);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (categoriasCache) return;
    let activo = true;
    fetchJSON(`${API}/categorias/`)
      .then((data) => {
        categoriasCache = toList(data);
        if (activo) setCategorias(categoriasCache);
      })
      .catch(() => activo && setError(true))
      .finally(() => activo && setLoading(false));
    return () => { activo = false; };
  }, []);

  return (
    <div className="cat-dropdown">
      <div className="cat-dropdown-eyebrow">Colecciones</div>
      <ul className="cat-dropdown-list">
        {loading && [0, 1, 2].map((i) => (
          <li key={i} className="cat-dropdown-skel"><span /></li>
        ))}
        {!loading && (error || categorias.length === 0) && (
          <li className="cat-dropdown-empty">
            {error ? "No se pudieron cargar" : "No hay categorías"}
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
        <button className="cat-dropdown-all" onClick={() => { navigate("/productos"); onClose(); }}>
          Ver todos los productos
        </button>
      </div>
    </div>
  );
}

// ── Header ───────────────────────────────────────────────────
export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);
  const catTimeoutRef = useRef(null);
  const userRef = useRef(null);

  const { totalItems, isOpen: cartOpen, openCart, closeCart } = useCart();
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Sombra al hacer scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cerrar menús al cambiar de página
  useEffect(() => {
    setMenuOpen(false);
    setCatOpen(false);
    setUserDropOpen(false);
  }, [location.pathname, location.search]);

  // Bloquear scroll con el menú móvil abierto
  useEffect(() => {
    document.body.classList.toggle("no-scroll", menuOpen);
    return () => document.body.classList.remove("no-scroll");
  }, [menuOpen]);

  // Cerrar el menú de usuario al hacer clic fuera o con Escape
  useEffect(() => {
    if (!userDropOpen) return;
    const onDown = (e) => {
      if (userRef.current && !userRef.current.contains(e.target)) setUserDropOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setUserDropOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [userDropOpen]);

  // Animación del contador del carrito cuando cambia
  const prevItems = useRef(totalItems);
  useEffect(() => {
    if (totalItems > prevItems.current) {
      setBadgeBump(true);
      const t = setTimeout(() => setBadgeBump(false), 450);
      prevItems.current = totalItems;
      return () => clearTimeout(t);
    }
    prevItems.current = totalItems;
  }, [totalItems]);

  useEffect(() => () => clearTimeout(catTimeoutRef.current), []);

  const handleLoginSuccess = (u) => {
    setLoginOpen(false);
    if (u?.is_staff || u?.is_superuser) navigate("/admin");
  };

  const closeLogin = useCallback(() => setLoginOpen(false), []);

  const esDesktop = () => window.matchMedia("(min-width: 993px)").matches;

  const openCat = () => {
    if (!esDesktop()) return;
    clearTimeout(catTimeoutRef.current);
    setCatOpen(true);
  };

  const closeCat = () => {
    if (!esDesktop()) return;
    catTimeoutRef.current = setTimeout(() => setCatOpen(false), 140);
  };

  return (
    <>
      <header className={`header ${scrolled ? "scrolled" : ""}`}>
        <nav className="nav-container" aria-label="Principal">

          <Link to="/landing" className="logo-mobile" aria-label="Inicio">
            <img src={logo} alt="Mestizo Mob" />
          </Link>

          {/* LINKS */}
          <div className={`nav-links ${menuOpen ? "open" : ""}`}>
            <NavLink to="/landing">INICIO</NavLink>

            {/* PRODUCTOS con dropdown */}
            <div
              className={`nav-productos-wrap ${catOpen ? "is-open" : ""}`}
              onMouseEnter={openCat}
              onMouseLeave={closeCat}
            >
              <div className="nav-productos-row">
                <NavLink to="/productos" className="nav-productos-link">
                  PRODUCTOS
                  <svg className="nav-chevron" viewBox="0 0 12 8" fill="none">
                    <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </NavLink>
                <button
                  type="button"
                  className="nav-cat-toggle"
                  aria-label="Ver categorías"
                  aria-expanded={catOpen}
                  onClick={() => setCatOpen((o) => !o)}
                >
                  <svg viewBox="0 0 12 8" fill="none">
                    <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              {catOpen && (
                <CategoriasDropdown
                  navigate={navigate}
                  onClose={() => { setCatOpen(false); setMenuOpen(false); }}
                />
              )}
            </div>

            <NavLink to="/cita">AGENDA UNA CITA</NavLink>
            <NavLink to="/personaliza">PERSONALIZA</NavLink>
          </div>

          {/* RIGHT SECTION */}
          <div className="right-section">

            <div className="user-container" ref={userRef}>
              <button className="user-btn"
                onClick={() => { if (isLoggedIn) setUserDropOpen((o) => !o); else setLoginOpen(true); }}
                title={isLoggedIn ? user.nombre : "Iniciar sesión"}
                aria-label={isLoggedIn ? `Cuenta de ${user.nombre}` : "Iniciar sesión"}>
                <FiUser className="user-icon" />
                {isLoggedIn && <span className="user-dot" />}
              </button>
              {isLoggedIn && userDropOpen && (
                <UserDropdown user={user} onClose={() => setUserDropOpen(false)} />
              )}
            </div>

            <button className="cart-container" onClick={openCart} aria-label={`Carrito (${totalItems})`}>
              <FiShoppingCart className="cart-icon" />
              {totalItems > 0 && (
                <span className={`cart-badge ${badgeBump ? "bump" : ""}`}>{totalItems}</span>
              )}
            </button>

            <button
              className={`hamburger ${menuOpen ? "active" : ""}`}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuOpen}
            >
              <span /><span /><span />
            </button>

            <Link to="/landing" className="logo-desktop" aria-label="Inicio">
              <img src={logo} alt="Mestizo Mob" />
            </Link>

          </div>
        </nav>
      </header>

      {menuOpen && <div className="nav-backdrop" onClick={() => setMenuOpen(false)} />}

      <CartDrawer isOpen={cartOpen} close={closeCart} />
      {loginOpen && <LoginModal onClose={closeLogin} onLoginSuccess={handleLoginSuccess} />}
    </>
  );
}
