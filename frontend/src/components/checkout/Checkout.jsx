import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FiLock, FiCheck } from "react-icons/fi";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { API, AUTH, WOMPI_PUBLIC_KEY, fetchJSON, formatCOP } from "../../config";
import "./checkout.css";

const DEPARTAMENTOS = [
  "Amazonas", "Antioquia", "Arauca", "Atlántico", "Bogotá D.C.", "Bolívar", "Boyacá", "Caldas",
  "Caquetá", "Casanare", "Cauca", "Cesar", "Chocó", "Córdoba", "Cundinamarca", "Guainía",
  "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño", "Norte de Santander",
  "Putumayo", "Quindío", "Risaralda", "San Andrés y Providencia", "Santander", "Sucre",
  "Tolima", "Valle del Cauca", "Vaupés", "Vichada",
];

// Campo reutilizable con etiqueta y error
function Campo({ label, name, value, onChange, error, type = "text", ...rest }) {
  return (
    <div className="ck-field">
      <label className="ck-label" htmlFor={`ck-${name}`}>{label}</label>
      <input
        id={`ck-${name}`}
        className={`ck-input ${error ? "ck-input--error" : ""}`}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        {...rest}
      />
      {error && <span className="ck-field-error">{error}</span>}
    </div>
  );
}

export default function Checkout() {
  const { cart, totalPrice, clearCart } = useCart();
  const { token, setSession, logout } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState(token ? "shipping" : "login");

  // Pedido confirmado (se guarda una copia porque el carrito se vacía)
  const [pedidoCreado, setPedidoCreado] = useState(null);
  const [resumenPedido, setResumenPedido] = useState(null);
  const [firma, setFirma] = useState(null);
  const [errorPago, setErrorPago] = useState("");

  const [shipForm, setShipForm] = useState({ direccion: "", ciudad: "", estado: "", codigo_postal: "" });
  const [loginForm, setLoginForm] = useState({ correo: "", contrasena: "" });
  const [regForm, setRegForm] = useState({
    identificacion: "", nombre: "", primerApellido: "", segundoApellido: "", correo: "", telefono: "",
    contrasena: "", confirmar_contrasena: "",
  });
  const [pwForm, setPwForm] = useState({ nueva_contrasena: "", confirmar_contrasena: "" });
  const [tempToken, setTempToken] = useState(null);
  const [registroOk, setRegistroOk] = useState(false);

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token && mode !== "change_password") setMode("shipping");
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearErrors = () => setErrors({});

  const handleChange = (setter) => (e) => {
    const { name, value } = e.target;
    setter((p) => ({ ...p, [name]: value }));
    if (errors[name]) setErrors((p) => ({ ...p, [name]: "" }));
  };

  // VALIDACIONES
  const validateShipping = () => {
    const e = {};
    if (!shipForm.direccion.trim()) e.direccion = "La dirección es requerida";
    if (!shipForm.ciudad.trim()) e.ciudad = "La ciudad es requerida";
    if (!shipForm.estado.trim()) e.estado = "El departamento es requerido";
    if (!shipForm.codigo_postal.trim()) e.codigo_postal = "El código postal es requerido";
    return e;
  };

  const validateLogin = () => {
    const e = {};
    if (!loginForm.correo.trim()) e.correo = "El correo es requerido";
    if (!loginForm.contrasena) e.contrasena = "La contraseña es requerida";
    return e;
  };

  const validateRegister = () => {
    const e = {};
    if (!regForm.identificacion.trim()) e.identificacion = "La identificación es requerida";
    if (!regForm.nombre.trim()) e.nombre = "El nombre es requerido";
    if (!regForm.primerApellido.trim()) e.primerApellido = "El primer apellido es requerido";
    if (!regForm.segundoApellido.trim()) e.segundoApellido = "El segundo apellido es requerido";
    if (!regForm.correo.trim()) e.correo = "El correo es requerido";
    else if (!/\S+@\S+\.\S+/.test(regForm.correo)) e.correo = "Correo inválido";
    if (!regForm.telefono.trim()) e.telefono = "El teléfono es requerido";
    else if (!/^\d{7,10}$/.test(regForm.telefono)) e.telefono = "Debe tener 7-10 dígitos";
    if (!regForm.contrasena) e.contrasena = "Elige una contraseña";
    else if (regForm.contrasena.length < 8) e.contrasena = "Mínimo 8 caracteres";
    if (regForm.contrasena !== regForm.confirmar_contrasena) e.confirmar_contrasena = "Las contraseñas no coinciden";
    return e;
  };

  const validatePassword = () => {
    const e = {};
    if (!pwForm.nueva_contrasena) e.nueva_contrasena = "La contraseña es requerida";
    else if (pwForm.nueva_contrasena.length < 8) e.nueva_contrasena = "Mínimo 8 caracteres";
    if (pwForm.nueva_contrasena !== pwForm.confirmar_contrasena) e.confirmar_contrasena = "Las contraseñas no coinciden";
    return e;
  };

  // Errores de campo que devuelve el backend ({ correo: "..." })
  const aplicarErroresServidor = (err) => {
    const campos = {};
    if (err.data && typeof err.data === "object") {
      Object.entries(err.data).forEach(([k, v]) => {
        if (!["error", "detail"].includes(k)) campos[k] = Array.isArray(v) ? v[0] : String(v);
      });
    }
    setErrors({ ...campos, global: err.message });
  };

  // LOGIN
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const valErrors = validateLogin();
    if (Object.keys(valErrors).length > 0) { setErrors(valErrors); return; }
    setLoading(true);
    clearErrors();
    try {
      const data = await fetchJSON(`${AUTH}/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: loginForm.correo.trim(), contrasena: loginForm.contrasena }),
      });
      if (data.debe_cambiar_contrasena) {
        setTempToken(data.token);
        setMode("change_password");
      } else {
        setSession({ token: data.token, user: data.user });
        setMode("shipping");
      }
    } catch (err) {
      aplicarErroresServidor(err);
    } finally {
      setLoading(false);
    }
  };

  // REGISTRO
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const valErrors = validateRegister();
    if (Object.keys(valErrors).length > 0) { setErrors(valErrors); return; }
    setLoading(true);
    clearErrors();
    try {
      const data = await fetchJSON(`${AUTH}/registro/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Las contraseñas se envían tal cual (sin recortar espacios)
        body: JSON.stringify(Object.fromEntries(
          Object.entries(regForm).map(([k, v]) => [k, k.includes("contrasena") ? v : v.trim()])
        )),
      });
      setSession({ token: data.token, user: data.user });
      setRegistroOk(true);
      setMode("shipping");
    } catch (err) {
      aplicarErroresServidor(err);
    } finally {
      setLoading(false);
    }
  };

  // CAMBIAR CONTRASEÑA
  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    const valErrors = validatePassword();
    if (Object.keys(valErrors).length > 0) { setErrors(valErrors); return; }
    setLoading(true);
    clearErrors();
    try {
      const data = await fetchJSON(`${AUTH}/cambiar-contrasena/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Token ${tempToken}` },
        body: JSON.stringify(pwForm),
      });
      setSession({ token: data.token, user: data.user });
      setTempToken(null);
      setMode("shipping");
    } catch (err) {
      aplicarErroresServidor(err);
    } finally {
      setLoading(false);
    }
  };

  // PEDIDO + ENVÍO
  const handleShippingSubmit = async (e) => {
    e.preventDefault();
    const valErrors = validateShipping();
    if (Object.keys(valErrors).length > 0) { setErrors(valErrors); return; }
    setLoading(true);
    clearErrors();
    const authHeaders = { "Content-Type": "application/json", Authorization: `Token ${token}` };
    try {
      const pedidoData = await fetchJSON(`${API}/pedidos/`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          items: cart.map((item) => ({ producto: item.id, cantidad: item.cantidad })),
        }),
      });

      await fetchJSON(`${API}/envios/`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ pedido: pedidoData.id, ...shipForm }),
      });

      setResumenPedido({ items: cart, total: Number(pedidoData.total), envio: shipForm });
      setPedidoCreado(pedidoData);
      clearCart();
    } catch (err) {
      if (err.status === 401) {
        logout();
        setErrors({ global: "Tu sesión expiró. Inicia sesión de nuevo para continuar." });
        setMode("login");
      } else {
        aplicarErroresServidor(err);
      }
    } finally {
      setLoading(false);
    }
  };

  // FIRMA WOMPI (el monto lo decide el servidor)
  // El servidor devuelve { signature, reference, amount, currency } calculados del pedido guardado
  useEffect(() => {
    if (!pedidoCreado) return;
    fetchJSON(`${API}/pedidos/wompi/firma/?pedido=${pedidoCreado.id}`, {
      headers: { Authorization: `Token ${token}` },
    })
      .then((data) => setFirma(data))
      .catch(() => setErrorPago("No pudimos preparar el pago en línea. Tu pedido quedó registrado y un asesor te contactará."));
  }, [pedidoCreado]); // eslint-disable-line react-hooks/exhaustive-deps

  // BOTÓN WOMPI
  useEffect(() => {
    if (!firma || !pedidoCreado) return;
    const script = document.createElement("script");
    script.src = "https://checkout.wompi.co/widget.js";
    script.setAttribute("data-render", "button");
    script.setAttribute("data-public-key", WOMPI_PUBLIC_KEY);
    script.setAttribute("data-currency", firma.currency);
    script.setAttribute("data-amount-in-cents", firma.amount);
    script.setAttribute("data-reference", firma.reference);
    script.setAttribute("data-signature:integrity", firma.signature);
    script.setAttribute("data-redirect-url", `${window.location.origin}/landing`);
    const container = document.getElementById("wompi-button");
    if (container) {
      container.innerHTML = "";
      container.appendChild(script);
    }
  }, [firma, pedidoCreado]);

  // ── PEDIDO CREADO → PAGO ──
  if (pedidoCreado) {
    return (
      <div className="ck-wrapper">
        <div className="ck-success">
          <div className="ck-success-icon"><FiCheck /></div>
          <h2 className="ck-success-title">¡Pedido #{pedidoCreado.id} creado!</h2>
          <p className="ck-success-sub">
            Te enviamos el resumen a tu correo. Finaliza tu pago para completar la compra.
          </p>

          {resumenPedido && (
            <div className="ck-success-resumen">
              {resumenPedido.items.map((it) => (
                <div key={it.key || it.id} className="ck-success-item">
                  <span>{it.nombre} <em>× {it.cantidad}</em></span>
                  <span>{formatCOP(it.precio * it.cantidad)}</span>
                </div>
              ))}
              <div className="ck-success-item ck-success-total">
                <span>Total</span>
                <span>{formatCOP(resumenPedido.total)}</span>
              </div>
            </div>
          )}

          {errorPago ? (
            <p className="ck-error-global">{errorPago}</p>
          ) : !firma ? (
            <p className="ck-success-sub"><span className="spinner" />Preparando pago seguro…</p>
          ) : null}
          <div id="wompi-button" className="ck-wompi"></div>
          {firma && <p className="ck-secure"><FiLock /> Pago seguro procesado por Wompi</p>}

          <button className="ck-btn-back" onClick={() => navigate("/landing")}>
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  // ── CARRITO VACÍO ──
  if (cart.length === 0) {
    return (
      <div className="ck-wrapper">
        <div className="ck-success">
          <p className="ck-success-title">Tu carrito está vacío</p>
          <p className="ck-success-sub">Explora nuestras piezas y encuentra la ideal para tu espacio.</p>
          <button className="ck-btn-back" onClick={() => navigate("/productos")}>
            Ir a la tienda
          </button>
        </div>
      </div>
    );
  }

  const pasoActual = mode === "shipping" ? 2 : 1;

  return (
    <div className="ck-wrapper">
      <div className="ck-inner">

        {/* Indicador de pasos */}
        <ol className="ck-progress" aria-label="Pasos de la compra">
          {["Cuenta", "Envío", "Pago"].map((label, i) => (
            <li
              key={label}
              className={`${i + 1 < pasoActual ? "done" : ""} ${i + 1 === pasoActual ? "active" : ""}`}
            >
              <span className="ck-progress-num">{i + 1 < pasoActual ? <FiCheck /> : i + 1}</span>
              <span className="ck-progress-label">{label}</span>
            </li>
          ))}
        </ol>

        <div className="ck-grid">

          {/* IZQUIERDA */}
          <div className="ck-left" key={mode}>

            {errors.global && <div className="ck-error-global" role="alert">{errors.global}</div>}

            {(mode === "login" || mode === "register") && (
              <div className="ck-auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  className={`ck-tab ${mode === "login" ? "ck-tab--active" : ""}`}
                  onClick={() => { setMode("login"); clearErrors(); }}
                >
                  Ya tengo cuenta
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  className={`ck-tab ${mode === "register" ? "ck-tab--active" : ""}`}
                  onClick={() => { setMode("register"); clearErrors(); }}
                >
                  Soy nuevo
                </button>
                <span className={`ck-tab-ink ${mode === "register" ? "right" : ""}`} />
              </div>
            )}

            {/* LOGIN */}
            {mode === "login" && (
              <>
                <h2 className="ck-section-title">Iniciar sesión</h2>
                <form className="ck-form" onSubmit={handleLoginSubmit} noValidate>
                  <Campo label="Correo" name="correo" type="email" autoComplete="email"
                    value={loginForm.correo} onChange={handleChange(setLoginForm)} error={errors.correo} />
                  <Campo label="Contraseña" name="contrasena" type="password" autoComplete="current-password"
                    value={loginForm.contrasena} onChange={handleChange(setLoginForm)} error={errors.contrasena} />
                  <button className="ck-btn-submit" disabled={loading}>
                    {loading ? <><span className="spinner" />Entrando…</> : "Iniciar sesión"}
                  </button>
                </form>
              </>
            )}

            {/* REGISTRO */}
            {mode === "register" && (
              <>
                <h2 className="ck-section-title">Crear cuenta</h2>
                <p className="ck-help">
                  Crea tu cuenta para comprar y seguir tus pedidos. Con tu correo y esta contraseña
                  podrás iniciar sesión cuando quieras.
                </p>
                <form className="ck-form" onSubmit={handleRegisterSubmit} noValidate>
                  <Campo label="Identificación" name="identificacion" inputMode="numeric"
                    value={regForm.identificacion} onChange={handleChange(setRegForm)} error={errors.identificacion} />
                  <Campo label="Nombre" name="nombre" autoComplete="given-name"
                    value={regForm.nombre} onChange={handleChange(setRegForm)} error={errors.nombre} />
                  <div className="ck-row">
                    <Campo label="Primer apellido" name="primerApellido" autoComplete="family-name"
                      value={regForm.primerApellido} onChange={handleChange(setRegForm)} error={errors.primerApellido} />
                    <Campo label="Segundo apellido" name="segundoApellido"
                      value={regForm.segundoApellido} onChange={handleChange(setRegForm)} error={errors.segundoApellido} />
                  </div>
                  <Campo label="Correo" name="correo" type="email" autoComplete="email"
                    value={regForm.correo} onChange={handleChange(setRegForm)} error={errors.correo} />
                  <Campo label="Teléfono" name="telefono" inputMode="tel" autoComplete="tel"
                    value={regForm.telefono} onChange={handleChange(setRegForm)} error={errors.telefono} />
                  <div className="ck-row">
                    <Campo label="Contraseña" name="contrasena" type="password" autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={regForm.contrasena} onChange={handleChange(setRegForm)} error={errors.contrasena} />
                    <Campo label="Confirmar contraseña" name="confirmar_contrasena" type="password" autoComplete="new-password"
                      value={regForm.confirmar_contrasena} onChange={handleChange(setRegForm)} error={errors.confirmar_contrasena} />
                  </div>
                  <button className="ck-btn-submit" disabled={loading}>
                    {loading ? <><span className="spinner" />Creando cuenta…</> : "Crear cuenta"}
                  </button>
                </form>
              </>
            )}

            {/* CAMBIAR CONTRASEÑA */}
            {mode === "change_password" && (
              <>
                <h2 className="ck-section-title">Crea tu contraseña</h2>
                <p className="ck-help">Ingresaste con una contraseña temporal. Elige una nueva para continuar.</p>
                <form className="ck-form" onSubmit={handleChangePasswordSubmit} noValidate>
                  <Campo label="Nueva contraseña" name="nueva_contrasena" type="password" autoComplete="new-password"
                    value={pwForm.nueva_contrasena} onChange={handleChange(setPwForm)} error={errors.nueva_contrasena} />
                  <Campo label="Confirmar contraseña" name="confirmar_contrasena" type="password" autoComplete="new-password"
                    value={pwForm.confirmar_contrasena} onChange={handleChange(setPwForm)} error={errors.confirmar_contrasena} />
                  <button className="ck-btn-submit" disabled={loading}>
                    {loading ? <><span className="spinner" />Guardando…</> : "Guardar y continuar"}
                  </button>
                </form>
              </>
            )}

            {/* ENVÍO */}
            {mode === "shipping" && (
              <>
                {registroOk && (
                  <div className="ck-info">
                    ¡Cuenta creada! Ya iniciaste sesión. La próxima vez entra con tu correo y la contraseña que elegiste.
                  </div>
                )}
                <h2 className="ck-section-title">Datos de envío</h2>
                <form className="ck-form" onSubmit={handleShippingSubmit} noValidate>
                  <Campo label="Dirección" name="direccion" autoComplete="street-address"
                    placeholder="Calle, número, apartamento"
                    value={shipForm.direccion} onChange={handleChange(setShipForm)} error={errors.direccion} />
                  <div className="ck-row">
                    <Campo label="Ciudad" name="ciudad" autoComplete="address-level2"
                      value={shipForm.ciudad} onChange={handleChange(setShipForm)} error={errors.ciudad} />
                    <Campo label="Departamento" name="estado" list="ck-departamentos" autoComplete="address-level1"
                      value={shipForm.estado} onChange={handleChange(setShipForm)} error={errors.estado} />
                    <datalist id="ck-departamentos">
                      {DEPARTAMENTOS.map((d) => <option key={d} value={d} />)}
                    </datalist>
                  </div>
                  <div className="ck-field--half">
                    <Campo label="Código postal" name="codigo_postal" inputMode="numeric" autoComplete="postal-code"
                      value={shipForm.codigo_postal} onChange={handleChange(setShipForm)} error={errors.codigo_postal} />
                  </div>
                  <button className="ck-btn-submit" disabled={loading}>
                    {loading ? <><span className="spinner" />Procesando…</> : `Confirmar pedido · ${formatCOP(totalPrice)}`}
                  </button>
                  <p className="ck-secure"><FiLock /> Tus datos viajan cifrados</p>
                </form>
              </>
            )}
          </div>

          {/* DERECHA — resumen */}
          <aside className="ck-right">
            <h2 className="ck-section-title">Resumen</h2>
            <ul className="ck-items">
              {cart.map((item) => (
                <li key={item.key || item.id} className="ck-item">
                  <span className="ck-item-thumb">
                    {item.imagen && <img src={item.imagen} alt={item.nombre} className="ck-item-img" />}
                    <span className="ck-item-qty">{item.cantidad}</span>
                  </span>
                  <div className="ck-item-info">
                    <span className="ck-item-nombre">{item.nombre}</span>
                    <span className="ck-item-cant">
                      {item.color ? `${item.color} · ` : ""}× {item.cantidad}
                    </span>
                  </div>
                  <span className="ck-item-precio">{formatCOP(item.precio * item.cantidad)}</span>
                </li>
              ))}
            </ul>
            <div className="ck-divider" />
            <div className="ck-total-row ck-sub-row">
              <span className="ck-total-label">Envío</span>
              <span className="ck-sub-val">A coordinar</span>
            </div>
            <div className="ck-total-row">
              <span className="ck-total-label">Total</span>
              <span className="ck-total-val">{formatCOP(totalPrice)}</span>
            </div>
          </aside>

        </div>
      </div>
    </div>
  );
}
