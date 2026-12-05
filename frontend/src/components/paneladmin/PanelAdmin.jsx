import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./PanelAdmin.css";
import { API as BASE, AUTH, CLOUDINARY_CLOUD } from "../../config";

/* ─── Auth ───────────────────────────────────────────────── */
const getAuthHeader = () => {
  const token = localStorage.getItem("auth_token");
  return token ? `Token ${token}` : null;
};
const clearAuthHeader = () => {
  localStorage.removeItem("auth_token");
  localStorage.removeItem("auth_user");
};
const isAdmin = () => {
  const token = localStorage.getItem("auth_token");
  if (!token) return false;
  try {
    const user = JSON.parse(localStorage.getItem("auth_user") || "{}");
    return !!(user.is_staff || user.is_superuser);
  } catch { return false; }
};
const apiFetch = (url, opts = {}) => {
  const auth = getAuthHeader();
  const headers = { ...(opts.headers || {}), ...(auth ? { Authorization: auth } : {}) };
  if (!(opts.body instanceof FormData) && !headers["Content-Type"] && opts.method && opts.method !== "GET")
    headers["Content-Type"] = "application/json";
  return fetch(url, { ...opts, headers }).then((res) => {
    // Token vencido o inválido → cerrar sesión del panel
    if (res.status === 401) window.dispatchEvent(new Event("mm:unauthorized"));
    return res;
  });
};
const tryLogin = async (correo, contrasena) => {
  try {
    const res = await fetch(`${AUTH}/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, contrasena }),
    });
    const data = await res.json();
    if (res.ok && data.token) {
      localStorage.setItem("auth_token", data.token);
      localStorage.setItem("auth_user", JSON.stringify(data.user));
      return { ok: true, user: data.user };
    }
    return { ok: false, error: data.error || "Credenciales incorrectas." };
  } catch (_) {
    return { ok: false, error: "No se pudo conectar con el servidor." };
  }
};

/* ─── Cloudinary URL ─────────────────────────────────────── */
const buildCloudinaryUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith("http")) return raw;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/${raw}`;
};
const buildCloudinaryRawUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith("http")) return raw;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/${raw}`;
};

/* ─── Thumbnail ──────────────────────────────────────────── */
const Thumb = ({ src, size = 48, radius = 6 }) => {
  const [err, setErr] = useState(false);
  const url = buildCloudinaryUrl(src);
  if (!url || err) return (
    <div style={{ width: size, height: size, borderRadius: radius, background: "var(--bg-surface)", border: "1px dashed var(--border-hover)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <span style={{ fontSize: size * 0.35, opacity: 0.3 }}>🖼</span>
    </div>
  );
  return <img src={url} onError={() => setErr(true)} style={{ width: size, height: size, borderRadius: radius, objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0, display: "block" }} alt="" />;
};

/* ─── Modelo3DStatus ─────────────────────────────────────── */
const Modelo3DStatus = ({ url, label, onClear }) => {
  if (!url) return null;
  const fullUrl = buildCloudinaryRawUrl(url);
  const filename = fullUrl ? fullUrl.split("/").pop().split("?")[0] : "modelo";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(76,175,125,0.08)", border: "1px solid rgba(76,175,125,0.25)", borderRadius: 6, padding: "8px 12px", marginBottom: 8 }}>
      <span style={{ fontSize: 20 }}>📦</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#4f7a43", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 2 }}>
          {label} guardado
        </div>
        <a href={fullUrl} target="_blank" rel="noreferrer"
          style={{ color: "#3f6b94", fontSize: 11, fontFamily: "'DM Mono', monospace", textDecoration: "none", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          title={fullUrl}>
          {filename} ↗
        </a>
      </div>
      <button type="button" onClick={onClear} title="Quitar modelo"
        style={{ background: "rgba(224,84,84,0.1)", border: "1px solid rgba(224,84,84,0.3)", color: "#b5452b", borderRadius: 4, padding: "3px 8px", fontSize: 11, cursor: "pointer", fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap", flexShrink: 0 }}>
        ✕ quitar
      </button>
    </div>
  );
};

/* ─── Badge estado citas ─────────────────────────────────── */
const ESTADO_COLORS = {
  pendiente: { bg: "rgba(232,197,71,0.15)", border: "rgba(232,197,71,0.4)", color: "#9a6a1c" },
  confirmada: { bg: "rgba(76,175,125,0.15)", border: "rgba(76,175,125,0.4)", color: "#4f7a43" },
  completada: { bg: "rgba(91,156,246,0.15)", border: "rgba(91,156,246,0.4)", color: "#3f6b94" },
  cancelada: { bg: "rgba(224,84,84,0.15)", border: "rgba(224,84,84,0.4)", color: "#b5452b" },
};
const EstadoBadge = ({ estado }) => {
  const s = ESTADO_COLORS[estado] || ESTADO_COLORS.pendiente;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: s.bg, border: `1px solid ${s.border}`, color: s.color, fontSize: 11, fontFamily: "'DM Mono', monospace", letterSpacing: "0.06em", textTransform: "uppercase", padding: "3px 10px", borderRadius: 20 }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
      {estado}
    </span>
  );
};

/* ─── Badge estado pedidos ───────────────────────────────── */
const ESTADO_PEDIDO_META = {
  pendiente: { bg: "rgba(232,197,71,0.15)", border: "rgba(232,197,71,0.4)", color: "#9a6a1c", icon: "🕐" },
  confirmado: { bg: "rgba(91,156,246,0.15)", border: "rgba(91,156,246,0.4)", color: "#3f6b94", icon: "✓" },
  en_preparacion: { bg: "rgba(168,130,255,0.15)", border: "rgba(168,130,255,0.4)", color: "#7457b8", icon: "⚙" },
  enviado: { bg: "rgba(255,170,68,0.15)", border: "rgba(255,170,68,0.4)", color: "#b8701c", icon: "🚚" },
  entregado: { bg: "rgba(76,175,125,0.15)", border: "rgba(76,175,125,0.4)", color: "#4f7a43", icon: "✅" },
  cancelado: { bg: "rgba(224,84,84,0.15)", border: "rgba(224,84,84,0.4)", color: "#b5452b", icon: "✕" },
};
const ESTADOS_PEDIDO = [
  { value: "pendiente", label: "Pendiente" },
  { value: "confirmado", label: "Confirmado" },
  { value: "en_preparacion", label: "En preparación" },
  { value: "enviado", label: "Enviado" },
  { value: "entregado", label: "Entregado" },
  { value: "cancelado", label: "Cancelado" },
];
const EstadoPedidoBadge = ({ estado }) => {
  const s = ESTADO_PEDIDO_META[estado] || ESTADO_PEDIDO_META.pendiente;
  const label = ESTADOS_PEDIDO.find((e) => e.value === estado)?.label || estado;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: s.bg, border: `1px solid ${s.border}`, color: s.color, fontSize: 11, fontFamily: "'DM Mono', monospace", letterSpacing: "0.06em", textTransform: "uppercase", padding: "3px 10px", borderRadius: 20, whiteSpace: "nowrap" }}>
      <span style={{ fontSize: 10 }}>{s.icon}</span>
      {label}
    </span>
  );
};

/* ─── Toast ──────────────────────────────────────────────── */
const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const remove = useCallback((id) => setToasts((p) => p.filter((t) => t.id !== id)), []);
  const add = useCallback((message, type = "info", duration = 4500) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => remove(id), duration);
  }, [remove]);
  return { toasts, add, remove };
};
const Toasts = ({ toasts, remove }) => (
  <div role="status" aria-live="polite" style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999, display: "flex", flexDirection: "column", gap: 10 }}>
    {toasts.map((t) => (
      <div key={t.id} onClick={() => remove(t.id)}
        style={{
          display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 10, cursor: "pointer",
          background: t.type === "success" ? "#edf4ea" : t.type === "error" ? "#fbeee9" : "var(--bg-surface)",
          border: `1px solid ${t.type === "success" ? "rgba(76,175,125,0.3)" : t.type === "error" ? "rgba(224,84,84,0.3)" : "var(--border)"}`,
          color: t.type === "success" ? "#4f7a43" : t.type === "error" ? "#b5452b" : "var(--text-primary)",
          fontSize: 13.5, minWidth: 240, maxWidth: 360, fontFamily: "'DM Sans', sans-serif", boxShadow: "var(--shadow-md)"
        }}>
        <span>{t.type === "success" ? "✓" : t.type === "error" ? "✕" : "·"}</span>
        <span>{t.message}</span>
      </div>
    ))}
  </div>
);

/* ─── Utilidades ─────────────────────────────────────────── */
const formatCOP = (v) => `$${Math.round(Number(v) || 0).toLocaleString("es-CO")}`;
const hoyISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
const parseFecha = (raw) => (raw ? new Date(String(raw).length === 10 ? `${raw}T00:00:00` : raw) : null);
const formatFecha = (raw, opts = { day: "2-digit", month: "short", year: "numeric" }) => {
  const d = parseFecha(raw);
  return !d || isNaN(d) ? "—" : d.toLocaleDateString("es-CO", opts);
};
const formatFechaHora = (raw) => {
  const d = parseFecha(raw);
  return !d || isNaN(d) ? "—" : d.toLocaleString("es-CO", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const toList = (data) => (Array.isArray(data) ? data : data?.results ?? []);
const fetchList = async (url) => {
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return toList(await res.json());
};
// Convierte la respuesta de error de DRF en un texto legible
const errorMsg = async (res, fallback) => {
  try {
    const data = await res.json();
    if (data?.error) return data.error;
    if (data?.detail) return data.detail;
    if (data && typeof data === "object") return Object.values(data).flat().join(" · ");
  } catch { /* respuesta sin cuerpo */ }
  return fallback;
};
// CSV con ; y BOM para que Excel en español lo abra con tildes y columnas bien
const descargarCSV = (nombre, filas) => {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "﻿" + filas.map((f) => f.map(esc).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
};
const useEscape = (onClose) => {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
};
const abrirWhatsApp = (telefono, mensaje) => {
  const tel = `57${String(telefono || "").replace(/\D/g, "")}`;
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener");
};

/* ─── Estilos DJ ─────────────────────────────────────────── */
const DJ = {
  page: { fontFamily: "'DM Sans', sans-serif", fontSize: 13.5, color: "var(--text-primary)" },
  fieldRow: { display: "flex", alignItems: "flex-start", borderBottom: "1px solid var(--border)", padding: "12px 0" },
  fieldLabel: { width: 180, minWidth: 180, fontFamily: "'DM Mono', monospace", fontSize: 11, fontWeight: 500, color: "var(--text-muted)", letterSpacing: "0.07em", textTransform: "uppercase", paddingTop: 8, paddingRight: 16 },
  fieldInput: { flex: 1 },
  input: { background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)", padding: "8px 10px", fontSize: 13.5, width: "100%", boxSizing: "border-box", outline: "none", borderRadius: 6, fontFamily: "'DM Sans', sans-serif" },
  textarea: { background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)", padding: "8px 10px", fontSize: 13.5, width: "100%", boxSizing: "border-box", minHeight: 120, resize: "vertical", outline: "none", borderRadius: 6, fontFamily: "'DM Sans', sans-serif" },
  select: { background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)", padding: "8px 10px", fontSize: 13.5, outline: "none", borderRadius: 6, fontFamily: "'DM Sans', sans-serif" },
  inlineHeader: { background: "var(--bg-surface)", borderLeft: "3px solid #9a6a1c", padding: "8px 14px", fontSize: 11, fontWeight: 500, fontFamily: "'DM Mono', monospace", color: "#9a6a1c", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 20 },
  inlineHeaderBlue: { background: "var(--bg-surface)", borderLeft: "3px solid #3f6b94", padding: "8px 14px", fontSize: 11, fontWeight: 500, fontFamily: "'DM Mono', monospace", color: "#3f6b94", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 20 },
  inlineHeaderGreen: { background: "var(--bg-surface)", borderLeft: "3px solid #4f7a43", padding: "8px 14px", fontSize: 11, fontWeight: 500, fontFamily: "'DM Mono', monospace", color: "#4f7a43", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 20 },
  inlineTable: { width: "100%", borderCollapse: "collapse" },
  inlineTh: { background: "var(--bg-hover)", padding: "8px 10px", fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "var(--text-muted)", textAlign: "left", letterSpacing: "0.06em", textTransform: "uppercase", borderBottom: "1px solid var(--border)" },
  inlineTd: { padding: "7px 8px", borderBottom: "1px solid var(--border)", verticalAlign: "middle" },
  inlineInput: { background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)", padding: "5px 8px", fontSize: 12.5, width: "100%", boxSizing: "border-box", outline: "none", borderRadius: 4, fontFamily: "'DM Sans', sans-serif" },
  addLink: { display: "inline-block", marginTop: 8, color: "#3f6b94", fontSize: 12.5, cursor: "pointer", fontFamily: "'DM Mono', monospace", textDecoration: "underline" },
  removeBtn: { background: "rgba(224,84,84,0.1)", border: "1px solid rgba(224,84,84,0.3)", color: "#b5452b", width: 24, height: 24, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, flexShrink: 0 },
  saveBar: { background: "var(--bg-hover)", padding: "14px 0", display: "flex", gap: 8, flexWrap: "wrap", borderTop: "1px solid var(--border)", marginTop: 24 },
  btnSave: { background: "#9a6a1c", color: "#fff", border: "none", padding: "10px 20px", fontSize: 13.5, cursor: "pointer", fontWeight: 600, borderRadius: 8, fontFamily: "'DM Sans', sans-serif" },
  btnAlt: { background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-hover)", padding: "10px 20px", fontSize: 13.5, cursor: "pointer", borderRadius: 8, fontFamily: "'DM Sans', sans-serif" },
  btnBack: { background: "transparent", color: "#3f6b94", border: "none", padding: "6px 0", fontSize: 13.5, cursor: "pointer", fontFamily: "'DM Sans', sans-serif", textDecoration: "underline" },
};

/* ─── Helpers ────────────────────────────────────────────── */
const emptyColor = () => ({ _uid: Math.random(), nombre: "", codigo_hex: "", imagen_file: null, DELETE: false });
const emptyImagen = (colorUid, colorId) => ({
  _uid: Math.random(), _colorUid: colorUid, _colorId: colorId || null,
  imagen_file: null, previewUrl: null, orden: 1, DELETE: false,
});
const emptyPlano = () => ({
  _uid: Math.random(), id: null,
  imagen_file: null, previewUrl: null,
  descripcion: "", orden: 1, DELETE: false,
});

const getItemPk = (section, item) => {
  if (!item) return null;
  if (section.key === "usuarios") return item.identificacion;
  return item.id;
};

/* ═══════════════════════════════════════════════════════════
   MODAL DETALLE PEDIDO
   ═══════════════════════════════════════════════════════════ */
const labelEstadoPedido = (estado) => ESTADOS_PEDIDO.find((e) => e.value === estado)?.label || estado;

// Selector de estado coloreado según el estado actual
const EstadoSelect = ({ value, opciones, meta, disabled, onChange }) => {
  const s = meta[value] || Object.values(meta)[0];
  return (
    <select className="pa-estado-select" value={value} disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      style={{ background: s.bg, borderColor: s.border, color: s.color }}>
      {opciones.map(({ value: v, label }) => <option key={v} value={v}>{label}</option>)}
    </select>
  );
};

const DetailBlock = ({ titulo, filas }) => (
  <div className="pa-detail-block">
    <div className="pa-detail-title">{titulo}</div>
    {filas.map(([k, v]) => (
      <div key={k} className="pa-kv"><span>{k}</span><span>{v}</span></div>
    ))}
  </div>
);

const PedidoDetalleModal = ({ pedido, onClose, onEstado, updating }) => {
  useEscape(onClose);
  if (!pedido) return null;
  const items = pedido.items || [];
  const nombre = `${pedido.usuario_nombre || ""} ${pedido.usuario_primer_apellido || ""}`.trim();
  const cliente = [
    ["Nombre", nombre],
    ["Identificación", pedido.usuario_identificacion],
    ["Correo", pedido.usuario_correo],
    ["Teléfono", pedido.usuario_telefono],
  ].filter(([, v]) => v);
  const envio = [
    ["Dirección", pedido.direccion],
    ["Ciudad", pedido.ciudad],
    ["Departamento", pedido.departamento],
    ["Código postal", pedido.codigo_postal],
  ].filter(([, v]) => v);

  return (
    <div className="pa-overlay" onClick={onClose}>
      <div className="pa-modal pa-modal--wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pa-modal-header">
          <h3>Pedido #{pedido.id}</h3>
          <button className="pa-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="pa-modal-body">
          <div className="pa-detail-top">
            <span className="pa-muted">{formatFechaHora(pedido.fecha)}</span>
            <EstadoSelect value={pedido.estado} opciones={ESTADOS_PEDIDO} meta={ESTADO_PEDIDO_META}
              disabled={updating} onChange={(v) => onEstado(pedido, v)} />
          </div>

          <div className="pa-detail-grid">
            <DetailBlock titulo="Cliente" filas={cliente} />
            {envio.length > 0
              ? <DetailBlock titulo="Envío" filas={envio} />
              : <div className="pa-detail-block"><div className="pa-detail-title">Envío</div><span className="pa-muted">Sin datos de envío.</span></div>}
          </div>

          <div className="pa-detail-title" style={{ marginTop: 18 }}>Productos ({items.length})</div>
          {items.length === 0 ? (
            <p className="pa-muted">Sin productos registrados.</p>
          ) : (
            <table className="pa-mini-table">
              <thead>
                <tr><th>Producto</th><th className="num">Cant.</th><th className="num">Precio</th><th className="num">Subtotal</th></tr>
              </thead>
              <tbody>
                {items.map((item, i) => {
                  const precio = item.precio_unitario;
                  return (
                    <tr key={item.id ?? i}>
                      <td>{item.producto_nombre || `Producto #${item.producto}`}</td>
                      <td className="num">{item.cantidad}</td>
                      <td className="num">{precio != null ? formatCOP(precio) : "—"}</td>
                      <td className="num">{precio != null ? formatCOP(precio * item.cantidad) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          <div className="pa-total-row">
            <span>Total</span>
            <strong>{formatCOP(pedido.total)}</strong>
          </div>

          {pedido.usuario_telefono && (
            <div className="pa-modal-actions">
              <button className="pa-btn pa-btn--whatsapp" onClick={() => abrirWhatsApp(
                pedido.usuario_telefono,
                `Hola ${pedido.usuario_nombre}, te contactamos de *Mestizo Mobiliario* sobre tu pedido *#${pedido.id}*, que se encuentra en estado *${labelEstadoPedido(pedido.estado)}*. ¿Tienes alguna pregunta?`
              )}>💬 Escribir por WhatsApp</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   PEDIDO SECTION
   ═══════════════════════════════════════════════════════════ */
const PedidoSection = ({ section, toast, onDataChange }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [detalleId, setDetalleId] = useState(null);
  const [updatingEstado, setUpdatingEstado] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setRows(await fetchList(section.endpoint)); }
    catch { toast("Error al cargar los pedidos.", "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const cambiarEstado = async (id, nuevoEstado) => {
    setUpdatingEstado(id);
    try {
      const res = await apiFetch(`${BASE}/pedidos/${id}/estado/`, {
        method: "PATCH", body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo actualizar el estado."));
      const label = labelEstadoPedido(nuevoEstado);
      // El backend avisa al cliente por correo en todos los estados menos "pendiente"
      toast(nuevoEstado === "pendiente" ? `Estado: ${label}.` : `Estado: ${label}. Se avisó al cliente por correo.`, "success");
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, estado: nuevoEstado } : r)));
      onDataChange?.();
    } catch (e) { toast(e.message || "No se pudo actualizar el estado.", "error"); }
    finally { setUpdatingEstado(null); }
  };

  const solicitarEstado = (pedido, nuevo) => {
    if (nuevo === pedido.estado) return;
    if (nuevo === "cancelado") setConfirmCancel(pedido);
    else cambiarEstado(pedido.id, nuevo);
  };

  const handleDelete = async (id) => {
    try {
      const res = await apiFetch(`${BASE}/pedidos/${id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo eliminar el pedido."));
      toast("Pedido eliminado.", "success");
      setRows((prev) => prev.filter((r) => r.id !== id));
      if (detalleId === id) setDetalleId(null);
      onDataChange?.();
    } catch (e) { toast(e.message, "error"); }
    setConfirmDelete(null);
  };

  const q = busqueda.trim().toLowerCase();
  const porBusqueda = rows.filter((r) => !q || [
    r.id, r.usuario_nombre, r.usuario_primer_apellido, r.usuario_correo,
    r.usuario_identificacion, r.usuario_telefono, r.ciudad,
  ].some((v) => String(v ?? "").toLowerCase().includes(q)));
  const filtered = porBusqueda.filter((r) => !filtroEstado || r.estado === filtroEstado);
  const totalFiltrado = filtered.filter((r) => r.estado !== "cancelado").reduce((s, r) => s + Number(r.total || 0), 0);
  const detalle = rows.find((r) => r.id === detalleId) || null;

  const exportar = () => {
    descargarCSV(`pedidos-${hoyISO()}.csv`, [
      ["Pedido", "Fecha", "Cliente", "Identificación", "Correo", "Teléfono", "Ciudad", "Dirección", "Productos", "Total", "Estado"],
      ...filtered.map((r) => [
        r.id, formatFecha(r.fecha),
        `${r.usuario_nombre || ""} ${r.usuario_primer_apellido || ""}`.trim(),
        r.usuario_identificacion, r.usuario_correo, r.usuario_telefono, r.ciudad, r.direccion,
        (r.items || []).map((i) => `${i.cantidad}x ${i.producto_nombre}`).join(", "),
        Math.round(Number(r.total) || 0), labelEstadoPedido(r.estado),
      ]),
    ]);
  };

  return (
    <div className="pa-section">
      {!loading && rows.length > 0 && (
        <div className="pa-chips">
          <button className={`pa-chip ${!filtroEstado ? "is-active" : ""}`} onClick={() => setFiltroEstado("")}>
            Todos <span className="pa-chip-count">{porBusqueda.length}</span>
          </button>
          {ESTADOS_PEDIDO.map(({ value, label }) => {
            const meta = ESTADO_PEDIDO_META[value];
            const active = filtroEstado === value;
            return (
              <button key={value} className={`pa-chip ${active ? "is-active" : ""}`}
                onClick={() => setFiltroEstado(active ? "" : value)}
                style={active ? { background: meta.bg, borderColor: meta.border, color: meta.color } : undefined}>
                <span>{meta.icon}</span> {label}
                <span className="pa-chip-count">{porBusqueda.filter((r) => r.estado === value).length}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="pa-section-bar">
        <input className="pa-search" placeholder="Buscar por cliente, correo, cédula, teléfono, ciudad o #pedido…"
          value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <button className="pa-btn pa-btn--ghost" onClick={exportar} disabled={!filtered.length}>⬇ Exportar CSV</button>
      </div>

      {!loading && (
        <p className="pa-count">
          {filtered.length} pedido{filtered.length !== 1 ? "s" : ""} · {formatCOP(totalFiltrado)} sin contar cancelados
        </p>
      )}

      {loading && <div className="pa-state"><div className="pa-spinner" /><span>Cargando…</span></div>}
      {!loading && filtered.length === 0 && (
        <div className="pa-state">
          <span className="pa-state-icon">📭</span>
          <span>{busqueda || filtroEstado ? "Ningún pedido coincide con el filtro." : "Aún no hay pedidos."}</span>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="pa-table-wrap">
          <table className="pa-table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Ciudad</th>
                <th className="num">Productos</th>
                <th className="num">Total</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const unidades = (row.items || []).reduce((s, i) => s + Number(i.cantidad || 0), 0);
                return (
                  <tr key={row.id} className="pa-row-click" onClick={() => setDetalleId(row.id)}>
                    <td>
                      <div className="pa-cell-main pa-mono pa-accent">#{row.id}</div>
                      <div className="pa-cell-sub">{formatFecha(row.fecha)}</div>
                    </td>
                    <td>
                      <div className="pa-cell-main">{`${row.usuario_nombre || ""} ${row.usuario_primer_apellido || ""}`.trim() || "—"}</div>
                      <div className="pa-cell-sub">{row.usuario_correo}</div>
                    </td>
                    <td>{row.ciudad || <span className="pa-empty">—</span>}</td>
                    <td className="num">{unidades}</td>
                    <td className="num pa-mono"><strong>{formatCOP(row.total)}</strong></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <EstadoSelect value={row.estado} opciones={ESTADOS_PEDIDO} meta={ESTADO_PEDIDO_META}
                        disabled={updatingEstado === row.id} onChange={(v) => solicitarEstado(row, v)} />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="pa-td-actions">
                        <button className="pa-action pa-action--edit" title="Ver detalle" onClick={() => setDetalleId(row.id)}>👁</button>
                        {row.usuario_telefono && (
                          <button className="pa-action pa-action--whatsapp" title={`WhatsApp a ${row.usuario_nombre}`}
                            onClick={() => abrirWhatsApp(row.usuario_telefono,
                              `Hola ${row.usuario_nombre}, te contactamos de *Mestizo Mobiliario* sobre tu pedido *#${row.id}*, que se encuentra en estado *${labelEstadoPedido(row.estado)}*. ¿Tienes alguna pregunta?`)}>
                            💬
                          </button>
                        )}
                        <button className="pa-action pa-action--del" title="Eliminar pedido" onClick={() => setConfirmDelete(row.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {detalle && (
        <PedidoDetalleModal pedido={detalle} onClose={() => setDetalleId(null)}
          onEstado={solicitarEstado} updating={updatingEstado === detalle.id} />
      )}
      {confirmCancel && (
        <Confirm
          titulo={`¿Cancelar el pedido #${confirmCancel.id}?`}
          mensaje="Se le enviará un correo al cliente avisando la cancelación."
          textoBoton="Sí, cancelar pedido"
          onConfirm={async () => { await cambiarEstado(confirmCancel.id, "cancelado"); setConfirmCancel(null); }}
          onCancel={() => setConfirmCancel(null)} />
      )}
      {confirmDelete !== null && (
        <Confirm
          titulo={`¿Eliminar el pedido #${confirmDelete}?`}
          mensaje="Se borra del historial y no se puede deshacer. Si solo quieres anularlo, cámbialo a Cancelado."
          onConfirm={() => handleDelete(confirmDelete)} onCancel={() => setConfirmDelete(null)} />
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   GALERÍA DE IMÁGENES GUARDADAS
   ═══════════════════════════════════════════════════════════ */
const ImageGallery = ({ imagenes, onDelete }) => {
  const visible = imagenes.filter((i) => !i.DELETE && i.url_existente);
  if (!visible.length) return (
    <div style={{ padding: "10px 12px", color: "var(--text-muted)", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>
      Sin imágenes guardadas aún.
    </div>
  );
  return (
    <div style={{ padding: "12px 12px 6px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {visible.map((img) => (
          <div key={img._uid} style={{ position: "relative", flexShrink: 0 }}>
            <a href={img.url_existente} target="_blank" rel="noreferrer"
              style={{ display: "block", borderRadius: 8, overflow: "hidden", border: "2px solid rgba(76,175,125,0.3)" }}>
              <img src={img.url_existente} alt={`orden ${img.orden}`}
                style={{ width: 88, height: 88, objectFit: "cover", display: "block" }}
                onError={(e) => { e.target.style.display = "none"; }} />
            </a>
            <span style={{ position: "absolute", bottom: 4, left: 4, background: "rgba(0,0,0,0.75)", color: "var(--text-primary)", fontSize: 9, fontFamily: "'DM Mono', monospace", padding: "1px 5px", borderRadius: 4 }}>
              #{img.orden}
            </span>
            <button type="button" title="Eliminar imagen" onClick={() => onDelete(img._uid)}
              style={{ position: "absolute", top: -7, right: -7, width: 22, height: 22, borderRadius: "50%", background: "#b5452b", border: "2px solid var(--bg-hover)", color: "#fff", fontSize: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, lineHeight: 1 }}>
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   FILA IMAGEN NUEVA
   ═══════════════════════════════════════════════════════════ */
const NewImageRow = ({ img, onChange, onRemove }) => {
  const [preview, setPreview] = useState(null);
  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    const url = URL.createObjectURL(file);
    setPreview(url);
    onChange(img._uid, "imagen_file", file);
  };
  useEffect(() => { return () => { if (preview) URL.revokeObjectURL(preview); }; }, [preview]);
  return (
    <tr>
      <td style={{ ...DJ.inlineTd, width: 72 }}>
        {preview ? (
          <img src={preview} alt="preview" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 6, border: "1px solid rgba(76,175,125,0.4)", display: "block" }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: 6, background: "var(--bg-surface)", border: "1px dashed var(--border-hover)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 22, opacity: 0.25 }}>🖼</span>
          </div>
        )}
      </td>
      <td style={DJ.inlineTd}>
        <input type="file" accept="image/*" onChange={handleFile} style={{ color: "var(--text-secondary)", fontSize: 11 }} />
        {img.imagen_file && <span style={{ color: "#4f7a43", fontSize: 11, display: "block", marginTop: 3 }}>✓ {img.imagen_file.name}</span>}
      </td>
      <td style={{ ...DJ.inlineTd, width: 90 }}>
        <input style={{ ...DJ.inlineInput, width: 60 }} type="number" value={img.orden}
          onChange={(e) => onChange(img._uid, "orden", e.target.value)} />
      </td>
      <td style={{ ...DJ.inlineTd, width: 60, textAlign: "center" }}>
        <button type="button" style={DJ.removeBtn} onClick={() => onRemove(img._uid)}>✕</button>
      </td>
    </tr>
  );
};

/* ═══════════════════════════════════════════════════════════
   FILA PLANO NUEVO
   ═══════════════════════════════════════════════════════════ */
const NewPlanoRow = ({ plano, onChange, onRemove }) => {
  const [preview, setPreview] = useState(null);
  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    const url = URL.createObjectURL(file);
    setPreview(url);
    onChange(plano._uid, "imagen_file", file);
  };
  useEffect(() => { return () => { if (preview) URL.revokeObjectURL(preview); }; }, [preview]);
  return (
    <tr>
      <td style={{ ...DJ.inlineTd, width: 72 }}>
        {preview ? (
          <img src={preview} alt="preview" style={{ width: 64, height: 64, objectFit: "contain", background: "#fff", borderRadius: 6, border: "1px solid rgba(91,156,246,0.4)", display: "block" }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: 6, background: "var(--bg-surface)", border: "1px dashed var(--border-hover)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 22, opacity: 0.25 }}>📐</span>
          </div>
        )}
      </td>
      <td style={DJ.inlineTd}>
        <input type="file" accept="image/*" onChange={handleFile} style={{ color: "var(--text-secondary)", fontSize: 11 }} />
        {plano.imagen_file && <span style={{ color: "#4f7a43", fontSize: 11, display: "block", marginTop: 3 }}>✓ {plano.imagen_file.name}</span>}
      </td>
      <td style={DJ.inlineTd}>
        <input style={DJ.inlineInput} type="text" value={plano.descripcion} placeholder="Ej: Vista frontal"
          onChange={(e) => onChange(plano._uid, "descripcion", e.target.value)} />
      </td>
      <td style={{ ...DJ.inlineTd, width: 72 }}>
        <input style={{ ...DJ.inlineInput, width: 56 }} type="number" value={plano.orden}
          onChange={(e) => onChange(plano._uid, "orden", e.target.value)} />
      </td>
      <td style={{ ...DJ.inlineTd, width: 48, textAlign: "center" }}>
        <button type="button" style={DJ.removeBtn} onClick={() => onRemove(plano._uid)}>✕</button>
      </td>
    </tr>
  );
};

/* ═══════════════════════════════════════════════════════════
   LOGIN SCREEN
   ═══════════════════════════════════════════════════════════ */
const LoginScreen = ({ onLogin }) => {
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    const result = await tryLogin(correo, contrasena);
    setLoading(false);
    if (!result.ok) { setError(result.error); return; }
    if (!result.user.is_staff && !result.user.is_superuser) {
      clearAuthHeader();
      setError("Tu cuenta no tiene acceso al panel de administración.");
      return;
    }
    onLogin(result.user);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-base)", fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@300;400;500;600&display=swap');`}</style>
      <form onSubmit={handleSubmit} style={{ background: "var(--bg-hover)", border: "1px solid var(--border)", borderRadius: 12, padding: "40px 36px", width: "100%", maxWidth: 380, margin: "0 16px", boxShadow: "var(--shadow-lg)" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: "#9a6a1c", marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#9a6a1c", boxShadow: "0 0 8px rgba(227,173,87,0.6)", display: "inline-block" }} />
            Panel de administración
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>Iniciar sesión</h2>
        </div>
        {error && <div style={{ background: "rgba(224,84,84,0.1)", border: "1px solid rgba(224,84,84,0.3)", color: "#b5452b", padding: "10px 14px", borderRadius: 8, fontSize: 13, marginBottom: 20, lineHeight: 1.5 }}>{error}</div>}
        {[
          { label: "Correo", type: "email", val: correo, set: setCorreo, placeholder: "admin@ejemplo.com" },
          { label: "Contraseña", type: "password", val: contrasena, set: setContrasena, placeholder: "••••••••" },
        ].map(({ label, type, val, set, placeholder }) => (
          <div key={label} style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 6 }}>{label}</label>
            <input type={type} value={val} onChange={(e) => set(e.target.value)} placeholder={placeholder} required
              style={{ width: "100%", padding: "11px 14px", background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 14, fontFamily: "'DM Sans', sans-serif", outline: "none", boxSizing: "border-box" }}
              onFocus={(e) => e.target.style.borderColor = "rgba(232,197,71,0.4)"}
              onBlur={(e) => e.target.style.borderColor = "var(--border)"}
            />
          </div>
        ))}
        <button type="submit" disabled={loading}
          style={{ width: "100%", marginTop: 8, padding: "12px 0", background: loading ? "#c9a46a" : "#9a6a1c", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, fontFamily: "'DM Sans', sans-serif", cursor: loading ? "not-allowed" : "pointer" }}>
          {loading ? "Conectando…" : "Entrar al panel"}
        </button>
      </form>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   PRODUCT FORM
   ═══════════════════════════════════════════════════════════ */
const ProductForm = ({ item, onBack, onSaved, toast }) => {
  const isEdit = !!item;

  const [form, setForm] = useState({
    nombre: item?.nombre || "",
    descripcion: item?.descripcion || "",
    precio: item?.precio || "",
    categoria: item?.categoria || "",
    stock: item?.stock ?? 0,
    alto: item?.alto || "",
    ancho: item?.ancho || "",
    profundidad: item?.profundidad || "",
    peso: item?.peso || "",
    material: item?.material || "",
    modelo_glb: null,
    modelo_usdz: null,
  });

  const [glbExistente, setGlbExistente] = useState(item?.modelo_glb || null);
  const [usdzExistente, setUsdzExistente] = useState(item?.modelo_usdz || null);
  const [glbNuevo, setGlbNuevo] = useState(null);
  const [usdzNuevo, setUsdzNuevo] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [saving, setSaving] = useState(false);

  const [colores, setColores] = useState(() => {
    if (item?.colores?.length) {
      return item.colores.map((c) => ({
        _uid: Math.random(), id: c.id, nombre: c.nombre,
        codigo_hex: c.codigo_hex || "", imagen_file: null,
        imagen_url_existente: c.imagen_url || null, DELETE: false,
      }));
    }
    return [emptyColor()];
  });

  const [imagenes, setImagenes] = useState(() => {
    if (!item?.colores?.length) return [];
    const resultado = [];
    item.colores.forEach((c) => {
      (c.imagenes || []).forEach((img) => {
        if (!img.imagen) return;
        resultado.push({
          _uid: Math.random(), _colorId: c.id, _colorUid: null,
          id: img.id, imagen_file: null, previewUrl: null,
          url_existente: img.imagen, orden: img.orden, DELETE: false,
        });
      });
    });
    return resultado;
  });

  const [planos, setPlanos] = useState(() => {
    if (!item?.imagenes_dimensiones?.length) return [];
    return item.imagenes_dimensiones.map((p) => ({
      _uid: Math.random(), id: p.id, imagen_file: null,
      url_existente: p.imagen || null, descripcion: p.descripcion || "",
      orden: p.orden || 1, DELETE: false,
    }));
  });

  const setPlanoField = (uid, k, v) => setPlanos((p) => p.map((pl) => pl._uid === uid ? { ...pl, [k]: v } : pl));
  const removePlano = (uid) => setPlanos((p) => p.map((pl) => pl._uid === uid ? { ...pl, DELETE: true } : pl));

  useEffect(() => {
    if (!isEdit) return;
    setImagenes((prev) => prev.map((img) => {
      if (img._colorUid) return img;
      const color = colores.find((c) => c.id === img._colorId);
      return color ? { ...img, _colorUid: color._uid } : img;
    }));
  }, []); // eslint-disable-line

  useEffect(() => {
    apiFetch(`${BASE}/categorias/`)
      .then((r) => r.json())
      .then((d) => setCategorias(Array.isArray(d) ? d : (d.results ?? [])))
      .catch(() => { });
  }, []);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const setColorField = (uid, k, v) => setColores((p) => p.map((c) => c._uid === uid ? { ...c, [k]: v } : c));
  const removeColor = (uid) => setColores((p) => p.map((c) => c._uid === uid ? { ...c, DELETE: true } : c));
  const setImagenField = (uid, k, v) => setImagenes((p) => p.map((i) => i._uid === uid ? { ...i, [k]: v } : i));
  const removeImagen = (uid) => setImagenes((p) => p.map((i) => i._uid === uid ? { ...i, DELETE: true } : i));

  const handleGlbChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setField("modelo_glb", file); setGlbNuevo(file.name); setGlbExistente(null);
  };
  const handleUsdzChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setField("modelo_usdz", file); setUsdzNuevo(file.name); setUsdzExistente(null);
  };

  const safeJson = async (res) => {
    const text = await res.text();
    try { return JSON.parse(text); } catch { return { _raw: text, status: res.status }; }
  };

  const handleSubmit = async (mode) => {
    if (!form.nombre || !form.precio) { toast("Nombre y precio son requeridos.", "error"); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("nombre", form.nombre);
      fd.append("descripcion", form.descripcion);
      fd.append("precio", form.precio);
      fd.append("stock", form.stock);
      if (form.categoria) fd.append("categoria", form.categoria);
      if (form.modelo_glb instanceof File) fd.append("modelo_glb", form.modelo_glb);
      if (form.modelo_usdz instanceof File) fd.append("modelo_usdz", form.modelo_usdz);
      // Si se quitó un modelo existente y no se subió otro, avisar al backend
      if (isEdit && item.modelo_glb && !glbExistente && !(form.modelo_glb instanceof File)) fd.append("modelo_glb_eliminar", "1");
      if (isEdit && item.modelo_usdz && !usdzExistente && !(form.modelo_usdz instanceof File)) fd.append("modelo_usdz_eliminar", "1");
      if (form.alto !== "") fd.append("alto", form.alto);
      if (form.ancho !== "") fd.append("ancho", form.ancho);
      if (form.profundidad !== "") fd.append("profundidad", form.profundidad);
      if (form.peso !== "") fd.append("peso", form.peso);
      if (form.material !== "") fd.append("material", form.material);

      const productoUrl = isEdit ? `${BASE}/productos/${item.id}/` : `${BASE}/productos/`;
      const productoRes = await apiFetch(productoUrl, { method: isEdit ? "PATCH" : "POST", body: fd });
      const productoData = await safeJson(productoRes);
      if (!productoRes.ok) {
        toast(productoData._raw ? `Error ${productoData.status}` : Object.values(productoData).flat().join(" · "), "error");
        setSaving(false); return;
      }
      const productoId = productoData.id;

      for (const img of imagenes.filter((i) => i.DELETE && i.id))
        await apiFetch(`${BASE}/imagenproducto/${img.id}/`, { method: "DELETE" }).catch(() => { });
      for (const pl of planos.filter((p) => p.DELETE && p.id))
        await apiFetch(`${BASE}/imagendimension/${pl.id}/`, { method: "DELETE" }).catch(() => { });

      for (const color of colores) {
        if (color.DELETE && color.id) {
          await apiFetch(`${BASE}/colores/${color.id}/`, { method: "DELETE" }).catch(() => { });
          continue;
        }
        if (color.DELETE || !color.nombre) continue;
        const cfd = new FormData();
        cfd.append("producto", productoId);
        cfd.append("nombre", color.nombre);
        if (color.codigo_hex) cfd.append("codigo_hex", color.codigo_hex);
        if (color.imagen_file) cfd.append("imagen_file", color.imagen_file);
        const colorUrl = color.id ? `${BASE}/colores/${color.id}/` : `${BASE}/colores/`;
        const colorRes = await apiFetch(colorUrl, { method: color.id ? "PATCH" : "POST", body: cfd });
        const colorData = await safeJson(colorRes);
        if (!colorRes.ok) { console.error("Error color:", colorData); continue; }
        const colorId = colorData.id;
        const nuevas = imagenes.filter((i) =>
          !i.DELETE && !i.id && i.imagen_file &&
          (i._colorUid === color._uid || i._colorId === color.id)
        );
        for (const img of nuevas) {
          const ifd = new FormData();
          ifd.append("color", colorId);
          ifd.append("imagen_upload", img.imagen_file);
          ifd.append("orden", img.orden);
          const imgRes = await apiFetch(`${BASE}/imagenproducto/`, { method: "POST", body: ifd });
          if (!imgRes.ok) toast("Error al subir una imagen.", "error");
        }
      }

      for (const pl of planos.filter((p) => !p.DELETE && !p.id && p.imagen_file)) {
        const pfd = new FormData();
        pfd.append("producto", productoId);
        pfd.append("imagen_upload", pl.imagen_file);
        pfd.append("descripcion", pl.descripcion || "");
        pfd.append("orden", pl.orden);
        const plRes = await apiFetch(`${BASE}/imagendimension/`, { method: "POST", body: pfd });
        if (!plRes.ok) toast("Error al subir un plano.", "error");
      }

      toast(isEdit ? "Producto actualizado." : "Producto creado.", "success");
      onSaved();
      if (mode === "save") { onBack(); }
      else if (mode === "add") {
        setForm({ nombre: "", descripcion: "", precio: "", categoria: "", stock: 0, alto: "", ancho: "", profundidad: "", peso: "", material: "", modelo_glb: null, modelo_usdz: null });
        setGlbExistente(null); setUsdzExistente(null); setGlbNuevo(null); setUsdzNuevo(null);
        setColores([emptyColor()]); setImagenes([]); setPlanos([]);
      }
    } catch (err) { toast("Error inesperado.", "error"); console.error(err); }
    finally { setSaving(false); }
  };

  const activeColores = colores.filter((c) => !c.DELETE);
  const activePlanosGuardados = planos.filter((p) => !p.DELETE && p.id && p.url_existente);
  const activePlanosNuevos = planos.filter((p) => !p.DELETE && !p.id);

  return (
    <div style={DJ.page}>
      <div style={{ marginBottom: 16 }}>
        <button style={DJ.btnBack} onClick={onBack}>← Volver a Productos</button>
      </div>
      <h2 style={{ color: "var(--text-primary)", fontSize: 17, fontWeight: 600, marginBottom: 24, fontFamily: "'DM Mono', monospace" }}>
        {isEdit ? `Editar: ${item.nombre}` : "Añadir producto"}
      </h2>

      {[
        { label: "Nombre *", content: <input style={DJ.input} type="text" value={form.nombre} onChange={(e) => setField("nombre", e.target.value)} /> },
        { label: "Descripción", content: <textarea style={DJ.textarea} value={form.descripcion} onChange={(e) => setField("descripcion", e.target.value)} /> },
        { label: "Precio *", content: <input style={{ ...DJ.input, width: 150 }} type="number" step="1" min="0" placeholder="Ej: 1250000" value={form.precio} onChange={(e) => setField("precio", e.target.value)} /> },
        {
          label: "Categoría", content: (
            <select style={DJ.select} value={form.categoria} onChange={(e) => setField("categoria", e.target.value)}>
              <option value="">----------</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          )
        },
        { label: "Stock", content: <input style={{ ...DJ.input, width: 100 }} type="number" value={form.stock} onChange={(e) => setField("stock", e.target.value)} /> },
      ].map(({ label, content }) => (
        <div key={label} style={DJ.fieldRow}>
          <div style={DJ.fieldLabel}>{label}</div>
          <div style={DJ.fieldInput}>{content}</div>
        </div>
      ))}

      <div style={DJ.inlineHeaderGreen}>Modelos 3D / Realidad aumentada</div>
      <div style={{ border: "1px solid rgba(76,175,125,0.15)", borderRadius: 8, overflow: "hidden", marginBottom: 8 }}>
        <div style={{ padding: "16px 16px 8px" }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>Modelo GLB (Android / Web AR)</div>
            <Modelo3DStatus url={glbExistente} label="GLB" onClear={() => { setGlbExistente(null); setField("modelo_glb", null); }} />
            {!glbExistente && (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--bg-surface)", border: "1px solid var(--border-hover)", borderRadius: 6, padding: "8px 14px", cursor: "pointer", fontFamily: "'DM Mono', monospace", fontSize: 11, color: "var(--text-secondary)" }}>
                  <span>📁</span><span>Seleccionar .glb</span>
                  <input type="file" accept=".glb" style={{ display: "none" }} onChange={handleGlbChange} />
                </label>
                {glbNuevo && <span style={{ color: "#4f7a43", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>✓ {glbNuevo}</span>}
              </div>
            )}
          </div>
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>Modelo USDZ (iOS AR)</div>
            <Modelo3DStatus url={usdzExistente} label="USDZ" onClear={() => { setUsdzExistente(null); setField("modelo_usdz", null); }} />
            {!usdzExistente && (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--bg-surface)", border: "1px solid var(--border-hover)", borderRadius: 6, padding: "8px 14px", cursor: "pointer", fontFamily: "'DM Mono', monospace", fontSize: 11, color: "var(--text-secondary)" }}>
                  <span>📁</span><span>Seleccionar .usdz</span>
                  <input type="file" accept=".usdz" style={{ display: "none" }} onChange={handleUsdzChange} />
                </label>
                {usdzNuevo && <span style={{ color: "#4f7a43", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>✓ {usdzNuevo}</span>}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={DJ.inlineHeader}>Dimensiones del producto</div>
      <div style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", marginBottom: 8 }}>
        <table style={DJ.inlineTable}>
          <thead><tr>
            <th style={DJ.inlineTh}>Alto (cm)</th>
            <th style={DJ.inlineTh}>Ancho (cm)</th>
            <th style={DJ.inlineTh}>Profundidad (cm)</th>
            <th style={DJ.inlineTh}>Peso (kg)</th>
            <th style={DJ.inlineTh}>Material</th>
          </tr></thead>
          <tbody><tr>
            <td style={DJ.inlineTd}><input style={{ ...DJ.inlineInput, width: 80 }} type="number" step="0.1" value={form.alto} placeholder="—" onChange={(e) => setField("alto", e.target.value)} /></td>
            <td style={DJ.inlineTd}><input style={{ ...DJ.inlineInput, width: 80 }} type="number" step="0.1" value={form.ancho} placeholder="—" onChange={(e) => setField("ancho", e.target.value)} /></td>
            <td style={DJ.inlineTd}><input style={{ ...DJ.inlineInput, width: 80 }} type="number" step="0.1" value={form.profundidad} placeholder="—" onChange={(e) => setField("profundidad", e.target.value)} /></td>
            <td style={DJ.inlineTd}><input style={{ ...DJ.inlineInput, width: 80 }} type="number" step="0.1" value={form.peso} placeholder="—" onChange={(e) => setField("peso", e.target.value)} /></td>
            <td style={DJ.inlineTd}><input style={DJ.inlineInput} type="text" value={form.material} placeholder="Ej: Madera de teca" onChange={(e) => setField("material", e.target.value)} /></td>
          </tr></tbody>
        </table>
      </div>

      <div style={DJ.inlineHeaderBlue}>Planos técnicos / imágenes de dimensiones</div>
      <div style={{ border: "1px solid rgba(91,156,246,0.15)", borderRadius: 8, overflow: "hidden", marginBottom: 8 }}>
        {activePlanosGuardados.length > 0 && (
          <>
            <div style={{ padding: "8px 12px 4px", fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#4f7a43", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              Guardados — {activePlanosGuardados.length} plano{activePlanosGuardados.length !== 1 ? "s" : ""}
            </div>
            <div style={{ padding: "8px 12px 12px", display: "flex", flexWrap: "wrap", gap: 12 }}>
              {activePlanosGuardados.map((pl) => (
                <div key={pl._uid} style={{ position: "relative", flexShrink: 0 }}>
                  <a href={pl.url_existente} target="_blank" rel="noreferrer"
                    style={{ display: "block", borderRadius: 8, overflow: "hidden", border: "2px solid rgba(91,156,246,0.3)", background: "#fff" }}>
                    <img src={pl.url_existente} alt={pl.descripcion || `plano ${pl.orden}`}
                      style={{ width: 100, height: 100, objectFit: "contain", display: "block", padding: 4 }}
                      onError={(e) => { e.target.style.display = "none"; }} />
                  </a>
                  {pl.descripcion && (
                    <span style={{ display: "block", textAlign: "center", fontSize: 10, color: "var(--text-secondary)", fontFamily: "'DM Mono', monospace", marginTop: 4, maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {pl.descripcion}
                    </span>
                  )}
                  <button type="button" onClick={() => removePlano(pl._uid)}
                    style={{ position: "absolute", top: -7, right: -7, width: 22, height: 22, borderRadius: "50%", background: "#b5452b", border: "2px solid var(--bg-hover)", color: "#fff", fontSize: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, lineHeight: 1 }}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {activePlanosNuevos.length > 0 && (
          <>
            <div style={{ padding: "8px 12px 2px", fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#3f6b94", letterSpacing: "0.06em", textTransform: "uppercase" }}>Nuevos a subir</div>
            <table style={DJ.inlineTable}>
              <thead><tr>
                <th style={{ ...DJ.inlineTh, width: 72 }}>Preview</th>
                <th style={DJ.inlineTh}>Archivo</th>
                <th style={DJ.inlineTh}>Descripción</th>
                <th style={{ ...DJ.inlineTh, width: 72 }}>Orden</th>
                <th style={{ ...DJ.inlineTh, width: 48 }}>Del.</th>
              </tr></thead>
              <tbody>
                {activePlanosNuevos.map((pl) => (
                  <NewPlanoRow key={pl._uid} plano={pl} onChange={setPlanoField} onRemove={removePlano} />
                ))}
              </tbody>
            </table>
          </>
        )}
        {activePlanosGuardados.length === 0 && activePlanosNuevos.length === 0 && (
          <div style={{ padding: "12px", color: "var(--text-muted)", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>Sin planos técnicos aún.</div>
        )}
        <div style={{ padding: "8px 12px" }}>
          <span style={DJ.addLink} onClick={() => setPlanos((p) => [...p, emptyPlano()])}>+ Agregar plano técnico</span>
        </div>
      </div>

      <div style={DJ.inlineHeader}>Colores del producto</div>
      {activeColores.map((color) => {
        const imagenesGuardadas = imagenes.filter((i) => !i.DELETE && i.url_existente && (i._colorId === color.id || i._colorUid === color._uid));
        const imagenesNuevas = imagenes.filter((i) => !i.DELETE && !i.url_existente && (i._colorUid === color._uid || i._colorId === color.id));
        const total = imagenesGuardadas.length + imagenesNuevas.length;
        return (
          <div key={color._uid} style={{ border: "1px solid var(--border)", borderRadius: 8, marginBottom: 16, overflow: "hidden" }}>
            <table style={DJ.inlineTable}>
              <thead><tr>
                <th style={{ ...DJ.inlineTh, width: 64 }}>Actual</th>
                <th style={DJ.inlineTh}>Nombre</th>
                <th style={DJ.inlineTh}>Hex</th>
                <th style={DJ.inlineTh}>Nueva imagen color</th>
                <th style={{ ...DJ.inlineTh, width: 60 }}>Del.</th>
              </tr></thead>
              <tbody><tr>
                <td style={{ ...DJ.inlineTd, width: 64 }}><Thumb src={color.imagen_url_existente} size={48} /></td>
                <td style={DJ.inlineTd}><input style={DJ.inlineInput} type="text" value={color.nombre} onChange={(e) => setColorField(color._uid, "nombre", e.target.value)} /></td>
                <td style={DJ.inlineTd}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {color.codigo_hex && <span style={{ width: 14, height: 14, borderRadius: 3, background: color.codigo_hex, border: "1px solid var(--border-hover)", flexShrink: 0 }} />}
                    <input style={{ ...DJ.inlineInput, width: 90 }} type="text" value={color.codigo_hex} onChange={(e) => setColorField(color._uid, "codigo_hex", e.target.value)} />
                  </div>
                </td>
                <td style={DJ.inlineTd}>
                  <input type="file" accept="image/*" onChange={(e) => setColorField(color._uid, "imagen_file", e.target.files[0])} style={{ color: "var(--text-secondary)", fontSize: 11 }} />
                  {color.imagen_file && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                      <img src={URL.createObjectURL(color.imagen_file)} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 4, border: "1px solid var(--border-hover)" }} />
                      <span style={{ color: "#4f7a43", fontSize: 11 }}>✓ {color.imagen_file.name}</span>
                    </div>
                  )}
                </td>
                <td style={{ ...DJ.inlineTd, textAlign: "center" }}>
                  <button type="button" style={DJ.removeBtn} onClick={() => removeColor(color._uid)}>✕</button>
                </td>
              </tr></tbody>
            </table>
            <div style={{ background: "rgba(76,175,125,0.08)", borderLeft: "3px solid #4f7a43", padding: "8px 14px", fontSize: 10, fontFamily: "'DM Mono', monospace", color: "#4f7a43", letterSpacing: "0.1em", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 8 }}>
              <span>Imágenes — {color.nombre || "sin nombre"}</span>
              <span style={{ background: total > 0 ? "rgba(76,175,125,0.2)" : "rgba(74,79,94,0.3)", border: `1px solid ${total > 0 ? "rgba(76,175,125,0.4)" : "rgba(74,79,94,0.3)"}`, color: total > 0 ? "#4f7a43" : "var(--text-muted)", borderRadius: 20, padding: "1px 8px", fontSize: 10, fontWeight: 600 }}>
                {total} imagen{total !== 1 ? "es" : ""}
              </span>
            </div>
            <ImageGallery imagenes={imagenesGuardadas} onDelete={removeImagen} />
            {imagenesNuevas.length > 0 && (
              <>
                <div style={{ padding: "8px 12px 2px", fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#3f6b94", letterSpacing: "0.06em", textTransform: "uppercase" }}>Nuevas a subir</div>
                <table style={DJ.inlineTable}>
                  <thead><tr>
                    <th style={{ ...DJ.inlineTh, width: 72 }}>Preview</th>
                    <th style={DJ.inlineTh}>Archivo</th>
                    <th style={{ ...DJ.inlineTh, width: 90 }}>Orden</th>
                    <th style={{ ...DJ.inlineTh, width: 60 }}>Del.</th>
                  </tr></thead>
                  <tbody>
                    {imagenesNuevas.map((img) => (
                      <NewImageRow key={img._uid} img={img} onChange={setImagenField} onRemove={removeImagen} />
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <div style={{ padding: "8px 12px" }}>
              <span style={DJ.addLink} onClick={() => setImagenes((p) => [...p, emptyImagen(color._uid, color.id)])}>+ Agregar imagen</span>
            </div>
          </div>
        );
      })}

      <span style={{ ...DJ.addLink, display: "inline-block", marginTop: 6 }} onClick={() => setColores((p) => [...p, emptyColor()])}>
        + Agregar color
      </span>

      <div style={DJ.saveBar}>
        <button type="button" style={DJ.btnSave} disabled={saving} onClick={() => handleSubmit("save")}>{saving ? "Guardando…" : "Guardar"}</button>
        <button type="button" style={DJ.btnAlt} disabled={saving} onClick={() => handleSubmit("add")}>Guardar y añadir otro</button>
        <button type="button" style={DJ.btnAlt} disabled={saving} onClick={() => handleSubmit("edit")}>Guardar y continuar</button>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   MODAL GENÉRICO
   ═══════════════════════════════════════════════════════════ */
const Modal = ({ section, item, onClose, onSaved, toast }) => {
  useEscape(onClose);
  const isEdit = !!item;
  const empty = Object.fromEntries(section.fields.map((f) => [f.name, f.type === "checkbox" ? (f.default ?? false) : ""]));
  const [form, setForm] = useState(isEdit ? { ...empty, ...item } : empty);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, type, value, checked } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const pk = getItemPk(section, item);
      const url = isEdit ? `${section.endpoint}${pk}/` : section.endpoint;
      const payload = Object.fromEntries(section.fields.map((f) => [f.name, form[f.name]]));
      if (!payload.contrasena) delete payload.contrasena;
      const res = await apiFetch(url, { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(payload) });
      if (!res.ok) { toast(await errorMsg(res, "Error al guardar."), "error"); return; }
      toast(isEdit ? "Cambios guardados." : "Registro creado.", "success");
      onSaved();
    } catch { toast("No se pudo conectar con el servidor.", "error"); }
    finally { setSaving(false); }
  };

  return (
    <div className="pa-overlay" onClick={onClose}>
      <div className="pa-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pa-modal-header">
          <h3>{isEdit ? "Editar" : "Añadir"} {section.singular || section.label}</h3>
          <button className="pa-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <form className="pa-modal-form" onSubmit={handleSubmit}>
          {section.fields.map((f) => {
            const requerido = !!f.required && !(isEdit && f.optionalOnEdit);
            if (f.type === "checkbox") return (
              <label key={f.name} className="pa-check">
                <input type="checkbox" name={f.name} checked={!!form[f.name]} onChange={handleChange} />
                <span>{f.label}</span>
                {f.help && <small>{f.help}</small>}
              </label>
            );
            return (
              <label key={f.name} className="pa-field">
                <span>{f.label}{requerido ? " *" : ""}</span>
                {f.type === "textarea" ? (
                  <textarea name={f.name} value={form[f.name] || ""} onChange={handleChange} required={requerido} />
                ) : (
                  <input name={f.name} type={f.type} value={form[f.name] || ""} onChange={handleChange}
                    required={requerido} disabled={isEdit && f.readOnlyOnEdit}
                    placeholder={isEdit && f.optionalOnEdit ? "Déjala en blanco para no cambiarla" : f.placeholder || ""} />
                )}
                {f.help && <small className="pa-help">{f.help}</small>}
              </label>
            );
          })}
          <div className="pa-modal-actions">
            <button type="button" className="pa-btn pa-btn--ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="pa-btn pa-btn--primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ─── Confirm ────────────────────────────────────────────── */
const Confirm = ({ titulo = "¿Eliminar este registro?", mensaje = "Esta acción no se puede deshacer.", textoBoton = "Eliminar", onConfirm, onCancel }) => {
  useEscape(onCancel);
  const [working, setWorking] = useState(false);
  const confirmar = async () => {
    setWorking(true);
    try { await onConfirm(); } finally { setWorking(false); }
  };
  return (
    <div className="pa-overlay" onClick={onCancel}>
      <div className="pa-confirm" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pa-confirm-icon">⚠</div>
        <p>{titulo}<br /><small>{mensaje}</small></p>
        <div className="pa-modal-actions">
          <button className="pa-btn pa-btn--ghost" onClick={onCancel} disabled={working}>Volver</button>
          <button className="pa-btn pa-btn--danger" onClick={confirmar} disabled={working}>{working ? "Procesando…" : textoBoton}</button>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   CITA SECTION
   ═══════════════════════════════════════════════════════════ */
const ESTADOS_CITA = [
  { value: "pendiente", label: "Pendiente" },
  { value: "confirmada", label: "Confirmada" },
  { value: "completada", label: "Completada" },
  { value: "cancelada", label: "Cancelada" },
];
const VISTAS_CITA = [
  { value: "proximas", label: "Próximas" },
  { value: "pasadas", label: "Pasadas" },
  { value: "todas", label: "Todas" },
];

const CitaSection = ({ section, toast, onDataChange }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState("proximas");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [updatingEstado, setUpdatingEstado] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setRows(await fetchList(section.endpoint)); }
    catch { toast("Error al cargar las citas.", "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const handleDelete = async (id) => {
    try {
      const res = await apiFetch(`${section.endpoint}${id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo eliminar la cita."));
      toast("Cita eliminada.", "success");
      setRows((prev) => prev.filter((r) => r.id !== id));
      onDataChange?.();
    } catch (e) { toast(e.message, "error"); }
    setConfirmDelete(null);
  };

  const handleEstado = async (id, nuevoEstado) => {
    setUpdatingEstado(id);
    try {
      const res = await apiFetch(`${section.endpoint}${id}/`, { method: "PATCH", body: JSON.stringify({ estado: nuevoEstado }) });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo actualizar el estado."));
      toast(`Cita marcada como ${ESTADOS_CITA.find((e) => e.value === nuevoEstado)?.label.toLowerCase()}.`, "success");
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, estado: nuevoEstado } : r)));
      onDataChange?.();
    } catch (e) { toast(e.message, "error"); }
    finally { setUpdatingEstado(null); }
  };

  const whatsappCita = (row) => {
    const fecha = formatFecha(row.fecha, { weekday: "long", day: "numeric", month: "long" });
    const hora = row.hora ? String(row.hora).slice(0, 5) : "";
    abrirWhatsApp(row.telefono, `Hola ${row.nombre}, te contactamos de *Mestizo Mobiliario* para confirmar tu cita del *${fecha}* a las *${hora}*. ¿Nos confirmas tu asistencia?`);
  };

  const hoy = hoyISO();
  const q = busqueda.trim().toLowerCase();
  const enVista = rows
    .filter((r) => vista === "todas" || (vista === "proximas" ? r.fecha >= hoy : r.fecha < hoy))
    .filter((r) => !q || ["identificacion", "nombre", "primerApellido", "correo", "telefono", "descripcion"]
      .some((c) => String(r[c] ?? "").toLowerCase().includes(q)));
  const filtered = enVista
    .filter((r) => !filtroEstado || (r.estado || "pendiente") === filtroEstado)
    .sort((a, b) => {
      const ka = `${a.fecha}T${a.hora}`, kb = `${b.fecha}T${b.hora}`;
      return vista === "proximas" ? ka.localeCompare(kb) : kb.localeCompare(ka);
    });

  return (
    <div className="pa-section">
      <div className="pa-chips">
        <div className="pa-segmented">
          {VISTAS_CITA.map((v) => (
            <button key={v.value} className={vista === v.value ? "is-active" : ""} onClick={() => setVista(v.value)}>{v.label}</button>
          ))}
        </div>
        {ESTADOS_CITA.map(({ value, label }) => {
          const meta = ESTADO_COLORS[value];
          const active = filtroEstado === value;
          return (
            <button key={value} className={`pa-chip ${active ? "is-active" : ""}`}
              onClick={() => setFiltroEstado(active ? "" : value)}
              style={active ? { background: meta.bg, borderColor: meta.border, color: meta.color } : undefined}>
              {label}
              <span className="pa-chip-count">{enVista.filter((r) => (r.estado || "pendiente") === value).length}</span>
            </button>
          );
        })}
      </div>

      <div className="pa-section-bar">
        <input className="pa-search" placeholder="Buscar por cliente, cédula, correo, teléfono o motivo…"
          value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>
      {!loading && <p className="pa-count">{filtered.length} cita{filtered.length !== 1 ? "s" : ""}</p>}
      {loading && <div className="pa-state"><div className="pa-spinner" /><span>Cargando…</span></div>}
      {!loading && filtered.length === 0 && (
        <div className="pa-state"><span className="pa-state-icon">📅</span>
          <span>{vista === "proximas" && !q && !filtroEstado ? "No hay citas próximas." : "Ninguna cita coincide con el filtro."}</span>
        </div>
      )}
      {!loading && filtered.length > 0 && (
        <div className="pa-table-wrap">
          <table className="pa-table">
            <thead><tr>
              <th>Fecha</th><th>Cliente</th><th>Contacto</th><th>Motivo</th><th>Estado</th><th>Acciones</th>
            </tr></thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className={row.fecha === hoy ? "pa-row-today" : ""}>
                  <td>
                    <div className="pa-cell-main">
                      {formatFecha(row.fecha, { weekday: "short", day: "2-digit", month: "short" })}
                      {row.fecha === hoy && <span className="pa-tag pa-tag--today">Hoy</span>}
                    </div>
                    <div className="pa-cell-sub pa-mono">{row.hora ? String(row.hora).slice(0, 5) : "—"}</div>
                  </td>
                  <td>
                    <div className="pa-cell-main">{`${row.nombre || ""} ${row.primerApellido || ""}`.trim() || "—"}</div>
                    <div className="pa-cell-sub pa-mono">{row.identificacion}</div>
                  </td>
                  <td>
                    <div className="pa-cell-main" style={{ fontSize: 12.5 }}>{row.correo || "—"}</div>
                    <div className="pa-cell-sub pa-mono">{row.telefono}</div>
                  </td>
                  <td><span className="pa-truncate" title={row.descripcion || ""}>{row.descripcion || <span className="pa-empty">—</span>}</span></td>
                  <td>
                    <EstadoSelect value={row.estado || "pendiente"} opciones={ESTADOS_CITA} meta={ESTADO_COLORS}
                      disabled={updatingEstado === row.id} onChange={(v) => handleEstado(row.id, v)} />
                  </td>
                  <td>
                    <div className="pa-td-actions">
                      {row.telefono && (
                        <button className="pa-action pa-action--whatsapp" title={`WhatsApp a ${row.nombre}`} onClick={() => whatsappCita(row)}>💬</button>
                      )}
                      <button className="pa-action pa-action--del" title="Eliminar" onClick={() => setConfirmDelete(row.id)}>🗑</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirmDelete !== null && (
        <Confirm titulo="¿Eliminar esta cita?" mensaje="Si el cliente no asistirá, puedes marcarla como Cancelada en lugar de borrarla."
          onConfirm={() => handleDelete(confirmDelete)} onCancel={() => setConfirmDelete(null)} />
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   PRODUCT SECTION
   ═══════════════════════════════════════════════════════════ */
const StockBadge = ({ stock }) => {
  const n = Number(stock) || 0;
  const cls = n <= 0 ? "pa-stock pa-stock--out" : n <= 3 ? "pa-stock pa-stock--low" : "pa-stock";
  return <span className={cls}>{n <= 0 ? "Agotado" : `${n} und.`}</span>;
};

const ProductSection = ({ section, toast }) => {
  const [view, setView] = useState("list");
  const [editItem, setEditItem] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setRows(await fetchList(section.endpoint)); }
    catch { toast("Error al cargar los productos.", "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const handleDelete = async (id) => {
    try {
      const res = await apiFetch(`${section.endpoint}${id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo eliminar el producto."));
      toast("Producto eliminado.", "success");
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (e) { toast(e.message, "error", 7000); }
    setConfirmDelete(null);
  };

  if (view === "form") {
    return <ProductForm item={editItem} onBack={() => { setView("list"); setEditItem(null); }} onSaved={() => load()} toast={toast} />;
  }

  const categorias = [...new Set(rows.map((r) => r.categoria_nombre).filter(Boolean))].sort();
  const q = busqueda.trim().toLowerCase();
  const filtered = rows
    .filter((r) => !filtroCategoria || r.categoria_nombre === filtroCategoria)
    .filter((r) => !q || ["nombre", "codigo", "categoria_nombre", "material"].some((c) => String(r[c] ?? "").toLowerCase().includes(q)));
  const agotados = rows.filter((r) => (Number(r.stock) || 0) <= 0).length;

  return (
    <div className="pa-section">
      <div className="pa-section-bar">
        <input className="pa-search" placeholder="Buscar por nombre, código, categoría o material…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <select className="pa-select" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button className="pa-btn pa-btn--primary" onClick={() => { setEditItem(null); setView("form"); }}>+ Añadir producto</button>
      </div>
      {!loading && (
        <p className="pa-count">
          {filtered.length} producto{filtered.length !== 1 ? "s" : ""}
          {agotados > 0 && <> · <span className="pa-warn">{agotados} agotado{agotados !== 1 ? "s" : ""}</span></>}
        </p>
      )}
      {loading && <div className="pa-state"><div className="pa-spinner" /><span>Cargando…</span></div>}
      {!loading && filtered.length === 0 && <div className="pa-state"><span className="pa-state-icon">🪑</span><span>{rows.length ? "Ningún producto coincide con el filtro." : "Aún no hay productos."}</span></div>}
      {!loading && filtered.length > 0 && (
        <div className="pa-table-wrap">
          <table className="pa-table">
            <thead><tr>
              <th style={{ width: 64 }}>Imagen</th><th>Producto</th><th>Categoría</th>
              <th className="num">Precio</th><th>Stock</th><th>Extras</th><th>Acciones</th>
            </tr></thead>
            <tbody>
              {filtered.map((row) => {
                const firstImg = row.colores?.flatMap((c) => c.imagenes || []).find((img) => img.imagen)?.imagen ?? null;
                const nColores = row.colores?.length || 0;
                return (
                  <tr key={row.id} className="pa-row-click" onClick={() => { setEditItem(row); setView("form"); }}>
                    <td style={{ padding: "8px 12px" }}><Thumb src={firstImg} size={44} radius={6} /></td>
                    <td>
                      <div className="pa-cell-main">{row.nombre}</div>
                      {row.codigo && <div className="pa-cell-sub pa-mono">{row.codigo}</div>}
                    </td>
                    <td>{row.categoria_nombre || <span className="pa-empty">—</span>}</td>
                    <td className="num pa-mono">{formatCOP(row.precio)}</td>
                    <td><StockBadge stock={row.stock} /></td>
                    <td>
                      <div className="pa-tags">
                        <span className="pa-tag">{nColores} color{nColores !== 1 ? "es" : ""}</span>
                        {row.modelo_glb && <span className="pa-tag pa-tag--ok">3D</span>}
                        {!firstImg && <span className="pa-tag pa-tag--warn">Sin foto</span>}
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="pa-td-actions">
                        <button className="pa-action pa-action--edit" title="Editar" onClick={() => { setEditItem(row); setView("form"); }}>✏</button>
                        <button className="pa-action pa-action--del" title="Eliminar" onClick={() => setConfirmDelete(row)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {confirmDelete && (
        <Confirm titulo={`¿Eliminar "${confirmDelete.nombre}"?`}
          mensaje="Si ya se vendió no se podrá eliminar; en ese caso pon su stock en 0 para ocultarlo."
          onConfirm={() => handleDelete(confirmDelete.id)} onCancel={() => setConfirmDelete(null)} />
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   SECTION TABLE GENÉRICA (categorías, usuarios)
   ═══════════════════════════════════════════════════════════ */
const usuarioActual = () => {
  try { return JSON.parse(localStorage.getItem("auth_user") || "{}"); } catch { return {}; }
};

const SectionTable = ({ section, toast }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const yo = usuarioActual();

  const load = async () => {
    setLoading(true);
    try { setRows(await fetchList(section.endpoint)); }
    catch { toast(`Error al cargar ${section.label.toLowerCase()}.`, "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [section.key]); // eslint-disable-line

  const handleDelete = async (item) => {
    const pk = getItemPk(section, item);
    try {
      const res = await apiFetch(`${section.endpoint}${pk}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo eliminar."));
      toast("Registro eliminado.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
    setConfirmDelete(null);
  };

  const q = busqueda.trim().toLowerCase();
  const filtered = rows.filter((r) => !q || section.columns.some((col) => String(r[col] ?? "").toLowerCase().includes(q)));

  const formatCell = (row, col) => {
    const val = row[col];
    if (col === "is_staff") return row.is_staff || row.is_superuser ? <span className="pa-tag pa-tag--accent">Admin</span> : <span className="pa-tag">Cliente</span>;
    if (col === "is_active") return val ? <span className="pa-tag pa-tag--ok">Activa</span> : <span className="pa-tag pa-tag--warn">Desactivada</span>;
    if (val === null || val === undefined || val === "") return <span className="pa-empty">—</span>;
    return String(val);
  };

  const esUsuarios = section.key === "usuarios";

  return (
    <div className="pa-section">
      <div className="pa-section-bar">
        <input className="pa-search" placeholder={`Buscar en ${section.label.toLowerCase()}…`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <button className="pa-btn pa-btn--primary" onClick={() => setModal("create")}>+ Añadir {section.singular || section.label}</button>
      </div>
      {!loading && <p className="pa-count">{filtered.length} registro{filtered.length !== 1 ? "s" : ""}</p>}
      {loading && <div className="pa-state"><div className="pa-spinner" /><span>Cargando…</span></div>}
      {!loading && filtered.length === 0 && <div className="pa-state"><span className="pa-state-icon">📭</span><span>{rows.length ? "Ningún registro coincide con la búsqueda." : "Sin registros."}</span></div>}
      {!loading && filtered.length > 0 && (
        <div className="pa-table-wrap">
          <table className="pa-table">
            <thead><tr>
              {section.columnLabels.map((l) => <th key={l}>{l}</th>)}
              <th>Acciones</th>
            </tr></thead>
            <tbody>
              {filtered.map((row, i) => {
                const esYo = esUsuarios && String(row.identificacion) === String(yo.identificacion);
                return (
                  <tr key={getItemPk(section, row) ?? i}>
                    {section.columns.map((col) => <td key={col}>{formatCell(row, col)}</td>)}
                    <td>
                      <div className="pa-td-actions">
                        <button className="pa-action pa-action--edit" onClick={() => setModal(row)} title="Editar">✏</button>
                        {!esYo && <button className="pa-action pa-action--del" onClick={() => setConfirmDelete(row)} title="Eliminar">🗑</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {modal && <Modal section={section} item={modal === "create" ? null : modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} toast={toast} />}
      {confirmDelete !== null && (
        <Confirm
          titulo={esUsuarios ? `¿Eliminar a ${confirmDelete.nombre} ${confirmDelete.primerApellido || ""}?` : "¿Eliminar este registro?"}
          mensaje={esUsuarios
            ? "También se borrarán sus pedidos y citas. Si solo quieres bloquear su acceso, edítalo y desmarca «Cuenta activa»."
            : "Esta acción no se puede deshacer."}
          onConfirm={() => handleDelete(confirmDelete)} onCancel={() => setConfirmDelete(null)} />
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   RESUMEN (inicio del panel)
   ═══════════════════════════════════════════════════════════ */
const POR_ATENDER = ["pendiente", "confirmado", "en_preparacion"];

const ResumenSection = ({ toast, irA }) => {
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([
      fetchList(`${BASE}/pedidos/lista/`),
      fetchList(`${BASE}/citas/lista/`),
      fetchList(`${BASE}/productos/`),
    ])
      .then(([pedidos, citas, productos]) => setData({ pedidos, citas, productos }))
      .catch(() => { toast("No se pudo cargar el resumen.", "error"); setData({ pedidos: [], citas: [], productos: [] }); });
  }, []); // eslint-disable-line

  if (!data) return <div className="pa-state"><div className="pa-spinner" /><span>Cargando resumen…</span></div>;

  const { pedidos, citas, productos } = data;
  const hoy = hoyISO();
  const mes = hoy.slice(0, 7);
  const delMes = pedidos.filter((p) => p.estado !== "cancelado" && String(p.fecha).slice(0, 7) === mes);
  const ventasMes = delMes.reduce((s, p) => s + Number(p.total || 0), 0);
  const porAtender = pedidos.filter((p) => POR_ATENDER.includes(p.estado));
  const pendientes = pedidos.filter((p) => p.estado === "pendiente").length;
  const citasProx = citas
    .filter((c) => c.fecha >= hoy && !["cancelada", "completada"].includes(c.estado))
    .sort((a, b) => `${a.fecha}T${a.hora}`.localeCompare(`${b.fecha}T${b.hora}`));
  const citasHoy = citasProx.filter((c) => c.fecha === hoy).length;
  const agotados = productos.filter((p) => (Number(p.stock) || 0) <= 0);
  const bajos = productos.filter((p) => { const n = Number(p.stock) || 0; return n > 0 && n <= 3; });
  const nombreMes = new Date().toLocaleDateString("es-CO", { month: "long" });

  const kpis = [
    { titulo: `Ventas de ${nombreMes}`, valor: formatCOP(ventasMes), sub: `${delMes.length} pedido${delMes.length !== 1 ? "s" : ""}, sin cancelados`, ir: "pedidos" },
    { titulo: "Pedidos por atender", valor: porAtender.length, sub: `${pendientes} pendiente${pendientes !== 1 ? "s" : ""} de confirmar`, ir: "pedidos", alerta: pendientes > 0 },
    { titulo: "Citas próximas", valor: citasProx.length, sub: citasHoy ? `${citasHoy} para hoy` : "Ninguna para hoy", ir: "citas", alerta: citasHoy > 0 },
    { titulo: "Productos agotados", valor: agotados.length, sub: `${bajos.length} con 3 o menos unidades`, ir: "productos", alerta: agotados.length > 0 },
  ];

  return (
    <div className="pa-section">
      <div className="pa-kpis">
        {kpis.map((k) => (
          <button key={k.titulo} className={`pa-kpi ${k.alerta ? "pa-kpi--alert" : ""}`} onClick={() => irA(k.ir)}>
            <span className="pa-kpi-title">{k.titulo}</span>
            <span className="pa-kpi-value">{k.valor}</span>
            <span className="pa-kpi-sub">{k.sub}</span>
          </button>
        ))}
      </div>

      <div className="pa-cards">
        <div className="pa-card">
          <div className="pa-card-head"><h2>Últimos pedidos</h2><button className="pa-link-btn" onClick={() => irA("pedidos")}>Ver todos →</button></div>
          {pedidos.length === 0 ? <p className="pa-muted">Aún no hay pedidos.</p> : (
            <ul className="pa-list">
              {pedidos.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <div>
                    <div className="pa-cell-main"><span className="pa-mono pa-accent">#{p.id}</span> {`${p.usuario_nombre || ""} ${p.usuario_primer_apellido || ""}`.trim()}</div>
                    <div className="pa-cell-sub">{formatFecha(p.fecha)} · {formatCOP(p.total)}</div>
                  </div>
                  <EstadoPedidoBadge estado={p.estado} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pa-card">
          <div className="pa-card-head"><h2>Próximas citas</h2><button className="pa-link-btn" onClick={() => irA("citas")}>Ver todas →</button></div>
          {citasProx.length === 0 ? <p className="pa-muted">No hay citas próximas.</p> : (
            <ul className="pa-list">
              {citasProx.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <div>
                    <div className="pa-cell-main">{`${c.nombre || ""} ${c.primerApellido || ""}`.trim()}</div>
                    <div className="pa-cell-sub">
                      {formatFecha(c.fecha, { weekday: "short", day: "2-digit", month: "short" })} · {String(c.hora || "").slice(0, 5)}
                      {c.fecha === hoy && <span className="pa-tag pa-tag--today">Hoy</span>}
                    </div>
                  </div>
                  <EstadoBadge estado={c.estado || "pendiente"} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pa-card">
          <div className="pa-card-head"><h2>Inventario por reponer</h2><button className="pa-link-btn" onClick={() => irA("productos")}>Ver productos →</button></div>
          {agotados.length + bajos.length === 0 ? <p className="pa-muted">Todo el inventario está al día. 👌</p> : (
            <ul className="pa-list">
              {[...agotados, ...bajos].slice(0, 6).map((p) => (
                <li key={p.id}>
                  <div className="pa-cell-main">{p.nombre}</div>
                  <StockBadge stock={p.stock} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   SECCIONES
   (Colores, imágenes y planos se gestionan dentro del formulario de Productos)
   ═══════════════════════════════════════════════════════════ */
const SECTIONS = [
  { key: "resumen", label: "Resumen", icon: "◧", descripcion: "Lo más importante de la tienda de un vistazo", isResumen: true },
  { key: "pedidos", label: "Pedidos", icon: "🧾", descripcion: "Cambia el estado y el cliente recibe un correo automático", endpoint: `${BASE}/pedidos/lista/`, isPedido: true },
  { key: "citas", label: "Citas", icon: "📅", descripcion: "Solicitudes de cita del showroom", endpoint: `${BASE}/citas/lista/`, isCita: true },
  { key: "productos", label: "Productos", icon: "🪑", descripcion: "Catálogo, colores, fotos, planos y modelos 3D", endpoint: `${BASE}/productos/`, isProducto: true },
  {
    key: "categorias", label: "Categorías", singular: "categoría", icon: "🏷", descripcion: "Agrupan los productos en la tienda",
    endpoint: `${BASE}/categorias/`,
    fields: [
      { name: "nombre", label: "Nombre", type: "text", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    columns: ["nombre", "descripcion"], columnLabels: ["Nombre", "Descripción"],
  },
  {
    key: "usuarios", label: "Usuarios", singular: "usuario", icon: "👤", descripcion: "Clientes registrados y administradores",
    endpoint: `${BASE}/usuarios/`,
    fields: [
      { name: "identificacion", label: "Identificación", type: "text", required: true, readOnlyOnEdit: true },
      { name: "nombre", label: "Nombre", type: "text", required: true },
      { name: "primerApellido", label: "Primer apellido", type: "text", required: true },
      { name: "segundoApellido", label: "Segundo apellido", type: "text" },
      { name: "correo", label: "Correo", type: "email", required: true },
      { name: "telefono", label: "Teléfono", type: "text" },
      { name: "contrasena", label: "Contraseña", type: "password", required: true, optionalOnEdit: true, help: "Mínimo 8 caracteres; no puede ser solo números ni muy común." },
      { name: "is_active", label: "Cuenta activa", type: "checkbox", default: true, help: "Desmárcala para bloquear el acceso sin borrar su historial." },
    ],
    columns: ["identificacion", "nombre", "primerApellido", "correo", "telefono", "is_staff", "is_active"],
    columnLabels: ["Identificación", "Nombre", "Apellido", "Correo", "Teléfono", "Rol", "Cuenta"],
  },
];

/* ═══════════════════════════════════════════════════════════
   PANEL ADMIN
   ═══════════════════════════════════════════════════════════ */
const PanelAdmin = ({ onLogout }) => {
  const [active, setActive] = useState(SECTIONS[0].key);
  const [reloadKey, setReloadKey] = useState(0);
  const [badges, setBadges] = useState({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toasts, add, remove } = useToast();
  const current = SECTIONS.find((s) => s.key === active);
  const yo = usuarioActual();

  // Contadores del menú: pedidos pendientes y citas pendientes desde hoy
  const cargarBadges = useCallback(async () => {
    try {
      const [pedidos, citas] = await Promise.all([fetchList(`${BASE}/pedidos/lista/`), fetchList(`${BASE}/citas/lista/`)]);
      const hoy = hoyISO();
      setBadges({
        pedidos: pedidos.filter((p) => p.estado === "pendiente").length,
        citas: citas.filter((c) => (c.estado || "pendiente") === "pendiente" && c.fecha >= hoy).length,
      });
    } catch { /* los contadores son opcionales */ }
  }, []);
  useEffect(() => { cargarBadges(); }, [cargarBadges, reloadKey]);

  const irA = (key) => { setActive(key); setSidebarOpen(false); window.scrollTo({ top: 0 }); };
  const props = { section: current, toast: add, onDataChange: cargarBadges };

  return (
    <>
      <Toasts toasts={toasts} remove={remove} />
      <button className="pa-hamburger" onClick={() => setSidebarOpen((o) => !o)} aria-label="Menú">
        <span /><span /><span />
      </button>
      <div className={`pa-sidebar-overlay ${sidebarOpen ? "is-open" : ""}`} onClick={() => setSidebarOpen(false)} />
      <div className="pa-layout">
        <aside className={`pa-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <div className="pa-logo">Mestizo · Admin</div>
          {yo.nombre && <div className="pa-user">Hola, {yo.nombre}</div>}
          <a href="/landing" className="pa-store-link">← Ir a la tienda</a>
          <nav className="pa-nav">
            {SECTIONS.map((s) => (
              <button key={s.key} className={`pa-nav-item ${active === s.key ? "pa-nav-item--active" : ""}`} onClick={() => irA(s.key)}>
                <span className="pa-nav-icon" aria-hidden="true">{s.icon}</span>
                <span className="pa-nav-label">{s.label}</span>
                {badges[s.key] > 0 && <span className="pa-nav-badge" title="Pendientes">{badges[s.key]}</span>}
              </button>
            ))}
          </nav>
          <button className="pa-logout" onClick={onLogout}>⎋ Cerrar sesión</button>
        </aside>
        <main className="pa-main">
          <div className="pa-main-header">
            <div>
              <h1>{current.label}</h1>
              {current.descripcion && <p className="pa-subtitle">{current.descripcion}</p>}
            </div>
            <button className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => setReloadKey((k) => k + 1)} title="Volver a cargar los datos">
              ↻ Actualizar
            </button>
          </div>
          {current.isResumen
            ? <ResumenSection key={`${active}-${reloadKey}`} toast={add} irA={irA} />
            : current.isPedido
              ? <PedidoSection key={`${active}-${reloadKey}`} {...props} />
              : current.isCita
                ? <CitaSection key={`${active}-${reloadKey}`} {...props} />
                : current.isProducto
                  ? <ProductSection key={`${active}-${reloadKey}`} {...props} />
                  : <SectionTable key={`${active}-${reloadKey}`} {...props} />
          }
        </main>
      </div>
    </>
  );
};

/* ═══════════════════════════════════════════════════════════
   APP ROOT
   ═══════════════════════════════════════════════════════════ */
const App = () => {
  const [authed, setAuthed] = useState(isAdmin);
  const { logout, setSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const handleStorage = () => setAuthed(isAdmin());
    const handleUnauthorized = () => {
      clearAuthHeader();
      logout();
      setAuthed(false);
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("mm:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("mm:unauthorized", handleUnauthorized);
    };
  }, [logout]);

  const handleLogin = (user) => {
    setSession({ token: localStorage.getItem("auth_token"), user });
    setAuthed(true);
  };
  // Cierra la sesión en todo el sitio, no solo en el panel
  const handleLogout = () => {
    clearAuthHeader();
    logout();
    navigate("/landing");
  };
  if (!authed) return <LoginScreen onLogin={handleLogin} />;
  return <PanelAdmin onLogout={handleLogout} />;
};

export default App;