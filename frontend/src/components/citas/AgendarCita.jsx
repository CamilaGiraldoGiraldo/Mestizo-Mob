import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { API, fetchJSON } from "../../config";
import { useAuth } from "../../context/AuthContext";
import "./AgendarCita.css";

// ── Toast component ──────────────────────────────────────────
const Toast = ({ toasts, removeToast }) => (
  <div className="toast-wrapper" aria-live="polite">
    {toasts.map((t) => (
      <div key={t.id} className={`toast toast--${t.type}`} onClick={() => removeToast(t.id)}>
        <span className="toast-icon">
          {t.type === "success" ? "✓" : t.type === "error" ? "✕" : "!"}
        </span>
        <span className="toast-msg">{t.message}</span>
        <div className="toast-bar" style={{ animationDuration: `${t.duration}ms` }} />
      </div>
    ))}
  </div>
);

// ── Hook ─────────────────────────────────────────────────────
const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const removeToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));
  const addToast = (message, type = "info", duration = 4000) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, duration }]);
    setTimeout(() => removeToast(id), duration);
  };
  return { toasts, addToast, removeToast };
};

const FORM_VACIO = {
  identificacion: "",
  nombre: "",
  primerApellido: "",
  segundoApellido: "",
  correo: "",
  telefono: "",
  fecha: "",
  hora: "",
  descripcion: "",
};

const hoyISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

// ── Main component ────────────────────────────────────────────
const AgendarCita = ({ titulo = "Agendar cita", subtitulo }) => {
  const { toasts, addToast, removeToast } = useToast();
  const { user, token } = useAuth();

  const [form, setForm] = useState(FORM_VACIO);
  const [enviando, setEnviando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [encontrado, setEncontrado] = useState(false);
  const [confirmada, setConfirmada] = useState(null);
  const [errores, setErrores] = useState({});
  const busquedaRef = useRef(null);
  const ultimaBusqueda = useRef("");

  // Si hay sesión, precarga el correo y nombre
  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        nombre: prev.nombre || user.nombre || "",
        primerApellido: prev.primerApellido || user.primerApellido || "",
        correo: prev.correo || user.correo || "",
        identificacion: prev.identificacion || user.identificacion || "",
      }));
    }
  }, [user]);

  useEffect(() => () => clearTimeout(busquedaRef.current), []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errores[name]) setErrores((p) => ({ ...p, [name]: "" }));
  };

  // Busca al cliente cuando deja de escribir (no en cada tecla)
  const buscarUsuario = (id) => {
    clearTimeout(busquedaRef.current);
    setEncontrado(false);
    // El backend solo devuelve datos al dueño de la cuenta (con sesión iniciada)
    if (!token || !id || id.length < 5) return;
    busquedaRef.current = setTimeout(async () => {
      if (ultimaBusqueda.current === id) return;
      ultimaBusqueda.current = id;
      setBuscando(true);
      try {
        const data = await fetchJSON(
          `${API}/citas/buscar-usuario/?identificacion=${encodeURIComponent(id)}`,
          { headers: { Authorization: `Token ${token}` } }
        );
        if (data && data.nombre) {
          setForm((prev) => ({
            ...prev,
            nombre: data.nombre || "",
            primerApellido: data.primerApellido || "",
            segundoApellido: data.segundoApellido || "",
            correo: data.correo || "",
            telefono: data.telefono || "",
          }));
          setEncontrado(true);
          addToast(`¡Hola de nuevo, ${data.nombre}! Cargamos tus datos.`, "success", 3000);
        }
      } catch {
        /* sin conexión: el usuario puede escribir sus datos igual */
      } finally {
        setBuscando(false);
      }
    }, 600);
  };

  const validar = () => {
    const e = {};
    if (!form.identificacion.trim()) e.identificacion = "Requerido";
    if (!form.nombre.trim()) e.nombre = "Requerido";
    if (!form.primerApellido.trim()) e.primerApellido = "Requerido";
    if (!/\S+@\S+\.\S+/.test(form.correo)) e.correo = "Correo inválido";
    if (!/^\d{7,10}$/.test(form.telefono.replace(/\s/g, ""))) e.telefono = "7 a 10 dígitos";
    if (!form.fecha) e.fecha = "Elige una fecha";
    else if (form.fecha < hoyISO()) e.fecha = "La fecha ya pasó";
    if (!form.hora) e.hora = "Elige una hora";
    return e;
  };

  const enviarCita = async (e) => {
    e.preventDefault();
    const val = validar();
    if (Object.keys(val).length) {
      setErrores(val);
      addToast("Revisa los campos marcados.", "error", 3500);
      return;
    }
    setEnviando(true);
    try {
      await fetchJSON(`${API}/citas/crear/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, telefono: form.telefono.replace(/\s/g, "") }),
      });
      setConfirmada({ nombre: form.nombre, fecha: form.fecha, hora: form.hora, correo: form.correo });
      setForm(FORM_VACIO);
      setErrores({});
      ultimaBusqueda.current = "";
    } catch (error) {
      if (error.data && typeof error.data === "object") {
        const campos = {};
        Object.entries(error.data).forEach(([k, v]) => {
          if (k in FORM_VACIO) campos[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setErrores(campos);
      }
      addToast(error.message || "Error al registrar la cita.", "error", 6000);
    } finally {
      setEnviando(false);
    }
  };

  const campo = (name, props = {}) => (
    <div className={`cita-field ${errores[name] ? "has-error" : ""} ${props.full ? "full" : ""}`}>
      <label htmlFor={`cita-${name}`}>{props.label}</label>
      <input
        id={`cita-${name}`}
        name={name}
        value={form[name]}
        onChange={props.onChange || handleChange}
        type={props.type || "text"}
        placeholder={props.placeholder}
        min={props.min}
        inputMode={props.inputMode}
        autoComplete={props.autoComplete}
        required={props.required}
      />
      {errores[name] && <span className="cita-error">{errores[name]}</span>}
    </div>
  );

  if (confirmada) {
    const fecha = new Date(`${confirmada.fecha}T${confirmada.hora}`);
    return (
      <div className="cita-container cita-ok">
        <div className="cita-ok-icon">✓</div>
        <h2>¡Solicitud recibida, {confirmada.nombre}!</h2>
        <p>
          Registramos tu cita para el{" "}
          <strong>
            {fecha.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })}
          </strong>{" "}
          a las{" "}
          <strong>{fecha.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}</strong>.
        </p>
        <p className="cita-ok-sub">
          Te enviamos la confirmación a <strong>{confirmada.correo}</strong>. Un asesor se comunicará contigo
          para confirmar.
        </p>
        <div className="cita-ok-actions">
          <button onClick={() => setConfirmada(null)} className="cita-btn-ghost">Agendar otra</button>
          <Link to="/productos" className="cita-btn">Ver productos</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Toast toasts={toasts} removeToast={removeToast} />

      <div className="cita-container">
        <span className="cita-eyebrow">Showroom · Llanogrande</span>
        <h2>{titulo}</h2>
        <p className="cita-sub">
          {subtitulo ||
            "Visítanos o agenda una asesoría. Te ayudamos a encontrar la pieza ideal para tu espacio."}
        </p>

        <form onSubmit={enviarCita} className="cita-form" noValidate>
          <div className={`cita-field full ${errores.identificacion ? "has-error" : ""}`}>
            <label htmlFor="cita-identificacion">Identificación</label>
            <div className="cita-id-wrap">
              <input
                id="cita-identificacion"
                name="identificacion"
                placeholder="Número de documento"
                inputMode="numeric"
                value={form.identificacion}
                onChange={(e) => {
                  handleChange(e);
                  buscarUsuario(e.target.value.trim());
                }}
                required
              />
              {buscando && <span className="cita-id-state"><span className="spinner" /></span>}
              {encontrado && !buscando && <span className="cita-id-state ok">✓</span>}
            </div>
            {errores.identificacion && <span className="cita-error">{errores.identificacion}</span>}
            {!errores.identificacion && (
              <span className="cita-hint">Si ya eres cliente, cargamos tus datos automáticamente.</span>
            )}
          </div>

          {campo("nombre", { label: "Nombre", placeholder: "Tu nombre", autoComplete: "given-name", required: true })}
          {campo("primerApellido", { label: "Primer apellido", autoComplete: "family-name", required: true })}
          {campo("segundoApellido", { label: "Segundo apellido (opcional)" })}
          {campo("telefono", { label: "Teléfono", placeholder: "300 000 0000", inputMode: "tel", autoComplete: "tel", required: true })}
          {campo("correo", { label: "Correo", type: "email", placeholder: "tucorreo@ejemplo.com", autoComplete: "email", required: true, full: true })}
          {campo("fecha", { label: "Fecha", type: "date", min: hoyISO(), required: true })}
          {campo("hora", { label: "Hora", type: "time", required: true })}

          <div className="cita-field full">
            <label htmlFor="cita-descripcion">¿Qué tienes en mente?</label>
            <textarea
              id="cita-descripcion"
              name="descripcion"
              placeholder="Cuéntanos qué pieza buscas, medidas, materiales…"
              value={form.descripcion}
              onChange={handleChange}
              maxLength={600}
            />
            <span className="cita-hint cita-count">{form.descripcion.length}/600</span>
          </div>

          <button type="submit" disabled={enviando} className="full">
            {enviando ? <><span className="spinner" />Enviando…</> : "Agendar cita"}
          </button>
        </form>
      </div>
    </>
  );
};

export default AgendarCita;
