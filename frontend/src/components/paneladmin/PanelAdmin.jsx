import React, { useState, useEffect, useCallback, useRef } from "react";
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

/* ─── Helpers ────────────────────────────────────────────── */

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
   ARCHIVOS: optimización de fotos y zona para soltar archivos
   ═══════════════════════════════════════════════════════════ */
const LIMITE_MB = 10; // límite por archivo del plan gratuito de Cloudinary
const MB = 1024 * 1024;
const tamanoTexto = (bytes) => (bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Reduce las fotos grandes (p. ej. del celular) a máx. 2000 px en WEBP: suben mucho más rápido.
const comprimirImagen = async (file, maxLado = 2000, calidad = 0.85) => {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return file; // GIF, SVG, HEIC: se suben tal cual
  try {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(1, maxLado / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * escala);
    const h = Math.round(bmp.height * escala);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/webp", calidad));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
};

// Valida y optimiza una lista de fotos. Devuelve [{ file, preview }] y avisa de las descartadas.
const prepararFotos = async (files, toast) => {
  const listas = [];
  for (const original of files) {
    if (!original.type.startsWith("image/")) {
      toast(`«${original.name}» no es una imagen.`, "error");
      continue;
    }
    if (/hei[cf]/i.test(original.type) || /\.hei[cf]$/i.test(original.name)) {
      toast(`«${original.name}» es HEIC (iPhone). Expórtala como JPG antes de subirla.`, "error", 7000);
      continue;
    }
    const file = await comprimirImagen(original);
    if (file.size > LIMITE_MB * MB) {
      toast(`«${original.name}» pesa ${tamanoTexto(file.size)}; el máximo es ${LIMITE_MB} MB.`, "error", 7000);
      continue;
    }
    listas.push({ file, preview: URL.createObjectURL(file) });
  }
  return listas;
};

const Dropzone = ({ onFiles, accept = "image/*", multiple = true, texto, ayuda, compacto = false }) => {
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);
  const abrir = () => inputRef.current && inputRef.current.click();
  return (
    <div
      className={`pf-drop ${over ? "is-over" : ""} ${compacto ? "is-compact" : ""}`}
      role="button" tabIndex={0}
      onClick={abrir}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } }}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]); }}
    >
      <input ref={inputRef} type="file" hidden accept={accept} multiple={multiple}
        onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
      <span className="pf-drop-icon" aria-hidden="true">⬆</span>
      <span className="pf-drop-text">{texto}</span>
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
};

// Miniatura con su estado (guardada / nueva / subiendo / error)
const FotoThumb = ({ src, estado, error, etiqueta, onMover, onQuitar, puedeIzq, puedeDer, contain = false }) => (
  <div className={`pf-thumb pf-thumb--${estado}`} title={error || ""}>
    <img src={src} alt="" loading="lazy" style={contain ? { objectFit: "contain", background: "#fff" } : undefined} />
    {etiqueta && <span className="pf-thumb-tag">{etiqueta}</span>}
    {estado === "pendiente" && <span className="pf-thumb-state">Nueva</span>}
    {estado === "subiendo" && <span className="pf-thumb-state"><span className="pf-mini-spin" /> Subiendo</span>}
    {estado === "error" && <span className="pf-thumb-state pf-thumb-state--error">⚠ Falló</span>}
    <div className="pf-thumb-actions">
      {onMover && <button type="button" disabled={!puedeIzq} onClick={() => onMover(-1)} aria-label="Mover a la izquierda">◀</button>}
      {onMover && <button type="button" disabled={!puedeDer} onClick={() => onMover(1)} aria-label="Mover a la derecha">▶</button>}
      <button type="button" className="danger" onClick={onQuitar} aria-label="Quitar">✕</button>
    </div>
  </div>
);

// Archivo de modelo 3D (GLB / USDZ)
const ModeloSlot = ({ etiqueta, ayuda, extension, valor, onChange, toast }) => {
  const inputRef = useRef(null);
  const elegir = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(extension)) {
      toast(`El archivo debe ser ${extension}.`, "error");
      return;
    }
    if (file.size > LIMITE_MB * MB) {
      toast(`«${file.name}» pesa ${tamanoTexto(file.size)}; el máximo es ${LIMITE_MB} MB. Redúcelo antes de subirlo.`, "error", 8000);
      return;
    }
    onChange({ ...valor, nuevo: file, quitar: false });
  };
  const existente = valor.existente && !valor.quitar;
  return (
    <div className="pf-model">
      <div className="pf-model-head">
        <strong>{etiqueta}</strong>
        <small>{ayuda}</small>
      </div>
      <input ref={inputRef} type="file" hidden accept={extension} onChange={(e) => { elegir(e.target.files[0]); e.target.value = ""; }} />
      {valor.nuevo ? (
        <div className="pf-model-file is-new">
          <span>📦 {valor.nuevo.name} · {tamanoTexto(valor.nuevo.size)}</span>
          <small>Se sube al guardar</small>
          <button type="button" className="pf-link" onClick={() => onChange({ ...valor, nuevo: null })}>Quitar</button>
        </div>
      ) : existente ? (
        <div className="pf-model-file">
          <a href={valor.existente} target="_blank" rel="noreferrer">✓ Archivo guardado ↗</a>
          <button type="button" className="pf-link" onClick={() => inputRef.current.click()}>Reemplazar</button>
          <button type="button" className="pf-link danger" onClick={() => onChange({ ...valor, quitar: true })}>Quitar</button>
        </div>
      ) : (
        <button type="button" className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => inputRef.current.click()}>
          Elegir archivo {extension}
        </button>
      )}
      {valor.quitar && valor.existente && !valor.nuevo && (
        <small className="pf-warn-text">Se quitará al guardar. <button type="button" className="pf-link" onClick={() => onChange({ ...valor, quitar: false })}>Deshacer</button></small>
      )}
    </div>
  );
};

const Card = ({ titulo, subtitulo, children, extra }) => (
  <section className="pf-card">
    <div className="pf-card-head">
      <div>
        <h3>{titulo}</h3>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {extra}
    </div>
    {children}
  </section>
);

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
let _uidSeq = 0;
const uid = () => `u${++_uidSeq}`;
const CAMPOS_NUMERICOS = ["alto", "ancho", "profundidad", "peso"];

const colorDesdeServidor = (c) => ({
  _uid: uid(), id: c.id, nombre: c.nombre || "", codigo_hex: c.codigo_hex || "",
  orig: { nombre: c.nombre || "", codigo_hex: c.codigo_hex || "" },
  muestraUrl: c.imagen_url || null, muestraNueva: null, error: "",
  fotos: [...(c.imagenes || [])]
    .filter((img) => img.imagen)
    .sort((a, b) => (a.orden || 0) - (b.orden || 0))
    .map((img) => ({ _uid: uid(), id: img.id, url: img.imagen, estado: "guardada", ordenGuardado: img.orden })),
});
const colorVacio = () => ({
  _uid: uid(), id: null, nombre: "", codigo_hex: "", orig: null,
  muestraUrl: null, muestraNueva: null, error: "", fotos: [],
});

const ProductForm = ({ item, onBack, onSaved, onNuevo, toast }) => {
  const [productoId, setProductoId] = useState(item?.id || null);
  const [codigo, setCodigo] = useState(item?.codigo || "");
  const [form, setForm] = useState({
    nombre: item?.nombre || "",
    descripcion: item?.descripcion || "",
    precio: item?.precio != null ? String(Math.round(Number(item.precio))) : "",
    categoria: item?.categoria ? String(item.categoria) : "",
    stock: item?.stock ?? 0,
    alto: item?.alto ?? "", ancho: item?.ancho ?? "", profundidad: item?.profundidad ?? "",
    peso: item?.peso ?? "", material: item?.material || "",
  });
  const [modelos, setModelos] = useState({
    glb: { existente: item?.modelo_glb || null, nuevo: null, quitar: false },
    usdz: { existente: item?.modelo_usdz || null, nuevo: null, quitar: false },
  });
  const [colores, setColores] = useState(() => (item?.colores?.length ? item.colores.map(colorDesdeServidor) : [colorVacio()]));
  const [planos, setPlanos] = useState(() => [...(item?.imagenes_dimensiones || [])]
    .sort((a, b) => (a.orden || 0) - (b.orden || 0))
    .map((p) => ({ _uid: uid(), id: p.id, url: p.imagen, descripcion: p.descripcion || "", descGuardada: p.descripcion || "", ordenGuardado: p.orden, estado: "guardada" })));
  const [eliminados, setEliminados] = useState({ fotos: [], colores: [], planos: [] });
  const [categorias, setCategorias] = useState([]);
  const [nuevaCategoria, setNuevaCategoria] = useState(null);
  const [errores, setErrores] = useState({});
  const [saving, setSaving] = useState(false);
  const [progreso, setProgreso] = useState(null);
  const [sucio, setSucio] = useState(false);
  const previews = useRef(new Set());

  useEffect(() => {
    fetchList(`${BASE}/categorias/`).then(setCategorias).catch(() => toast("No se pudieron cargar las categorías.", "error"));
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []); // eslint-disable-line

  // Avisar antes de cerrar la pestaña con cambios sin guardar
  useEffect(() => {
    if (!sucio) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [sucio]);

  const marcar = () => setSucio(true);
  const setField = (k, v) => { setForm((p) => ({ ...p, [k]: v })); setErrores((e) => ({ ...e, [k]: undefined })); marcar(); };
  const updColor = (u, cambios) => { setColores((cs) => cs.map((c) => (c._uid === u ? { ...c, ...cambios } : c))); marcar(); };

  const agregarFotos = async (colorUid, files) => {
    const listas = await prepararFotos(files, toast);
    if (!listas.length) return;
    listas.forEach((l) => previews.current.add(l.preview));
    setColores((cs) => cs.map((c) => (c._uid !== colorUid ? c : {
      ...c, fotos: [...c.fotos, ...listas.map((l) => ({ _uid: uid(), id: null, file: l.file, url: l.preview, estado: "pendiente" }))],
    })));
    marcar();
  };
  const moverFoto = (colorUid, i, dir) => {
    setColores((cs) => cs.map((c) => {
      if (c._uid !== colorUid) return c;
      const fotos = [...c.fotos];
      [fotos[i], fotos[i + dir]] = [fotos[i + dir], fotos[i]];
      return { ...c, fotos };
    }));
    marcar();
  };
  const quitarFoto = (colorUid, foto) => {
    if (foto.id) setEliminados((e) => ({ ...e, fotos: [...e.fotos, foto.id] }));
    setColores((cs) => cs.map((c) => (c._uid === colorUid ? { ...c, fotos: c.fotos.filter((f) => f._uid !== foto._uid) } : c)));
    marcar();
  };
  const quitarColor = (color) => {
    if ((color.fotos.length || color.id) && !window.confirm(`¿Quitar el color «${color.nombre || "sin nombre"}» y sus ${color.fotos.length} foto(s)?`)) return;
    if (color.id) setEliminados((e) => ({ ...e, colores: [...e.colores, color.id] }));
    setColores((cs) => cs.filter((c) => c._uid !== color._uid));
    marcar();
  };
  const elegirMuestra = async (colorUid, files) => {
    const [l] = await prepararFotos(files.slice(0, 1), toast);
    if (!l) return;
    previews.current.add(l.preview);
    updColor(colorUid, { muestraNueva: l });
  };
  const agregarPlanos = async (files) => {
    const listas = await prepararFotos(files, toast);
    if (!listas.length) return;
    listas.forEach((l) => previews.current.add(l.preview));
    setPlanos((ps) => [...ps, ...listas.map((l) => ({ _uid: uid(), id: null, file: l.file, url: l.preview, descripcion: "", estado: "pendiente" }))]);
    marcar();
  };
  const moverPlano = (i, dir) => {
    setPlanos((ps) => { const n = [...ps]; [n[i], n[i + dir]] = [n[i + dir], n[i]]; return n; });
    marcar();
  };
  const quitarPlano = (plano) => {
    if (plano.id) setEliminados((e) => ({ ...e, planos: [...e.planos, plano.id] }));
    setPlanos((ps) => ps.filter((p) => p._uid !== plano._uid));
    marcar();
  };

  const crearCategoria = async () => {
    const nombre = (nuevaCategoria || "").trim();
    if (!nombre) return;
    const res = await apiFetch(`${BASE}/categorias/`, { method: "POST", body: JSON.stringify({ nombre }) });
    if (!res.ok) { toast(await errorMsg(res, "No se pudo crear la categoría."), "error"); return; }
    const cat = await res.json();
    setCategorias((cs) => [...cs, cat].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
    setField("categoria", String(cat.id));
    setNuevaCategoria(null);
    toast(`Categoría «${cat.nombre}» creada.`, "success");
  };

  const volver = () => {
    if (sucio && !window.confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) return;
    onBack();
  };

  const validar = () => {
    const e = {};
    if (!form.nombre.trim()) e.nombre = "Escribe el nombre del producto.";
    if (!form.precio || Number(form.precio) <= 0) e.precio = "Escribe un precio mayor que cero.";
    if (!form.categoria) e.categoria = "Elige una categoría (o crea una nueva).";
    if (form.stock === "" || Number(form.stock) < 0) e.stock = "El stock no puede ser negativo.";
    CAMPOS_NUMERICOS.forEach((k) => { if (form[k] !== "" && Number(form[k]) < 0) e[k] = "No puede ser negativo."; });
    return e;
  };

  // Lee la respuesta de error de DRF y la reparte por campo
  const erroresDeRespuesta = async (res) => {
    try {
      const data = await res.json();
      if (data && typeof data === "object" && !Array.isArray(data)) {
        const porCampo = {};
        Object.entries(data).forEach(([k, v]) => { porCampo[k] = Array.isArray(v) ? v.join(" ") : String(v); });
        return porCampo;
      }
    } catch { /* sin cuerpo */ }
    return { general: `El servidor respondió ${res.status}.` };
  };

  const guardar = async (modo) => {
    const val = validar();
    if (Object.keys(val).length) {
      setErrores(val);
      toast("Revisa los campos marcados.", "error");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErrores({});
    setSaving(true);

    const fallos = [];
    let cs = colores.map((c) => ({ ...c, fotos: c.fotos.map((f) => ({ ...f })) }));
    let ps = planos.map((p) => ({ ...p }));
    let elim = { fotos: [...eliminados.fotos], colores: [...eliminados.colores], planos: [...eliminados.planos] };

    // Pasos para la barra de progreso
    const fotosPend = cs.reduce((s, c) => s + c.fotos.filter((f) => !f.id).length, 0);
    const total = 1 + elim.fotos.length + elim.colores.length + elim.planos.length + cs.length + fotosPend + ps.filter((p) => !p.id).length;
    let hechos = 0;
    const paso = (texto) => { hechos += 1; setProgreso({ pct: Math.min(100, Math.round((hechos / total) * 100)), texto }); };
    setProgreso({ pct: 2, texto: "Guardando la información del producto…" });

    try {
      // 1 ─ Producto
      const fd = new FormData();
      fd.append("nombre", form.nombre.trim());
      fd.append("descripcion", form.descripcion.trim());
      fd.append("precio", String(Math.round(Number(form.precio))));
      fd.append("stock", String(Math.max(0, parseInt(form.stock, 10) || 0)));
      fd.append("categoria", form.categoria);
      fd.append("material", form.material.trim());
      CAMPOS_NUMERICOS.forEach((k) => { if (form[k] !== "" && form[k] !== null) fd.append(k, form[k]); });
      ["glb", "usdz"].forEach((t) => {
        const m = modelos[t];
        if (m.nuevo) fd.append(`modelo_${t}`, m.nuevo);
        else if (m.quitar && m.existente) fd.append(`modelo_${t}_eliminar`, "1");
      });
      const res = await apiFetch(productoId ? `${BASE}/productos/${productoId}/` : `${BASE}/productos/`, {
        method: productoId ? "PATCH" : "POST", body: fd,
      });
      if (!res.ok) {
        const errs = await erroresDeRespuesta(res);
        setErrores(errs);
        toast(errs.general || Object.values(errs)[0] || "No se pudo guardar el producto.", "error", 7000);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const prod = await res.json();
      const id = prod.id;
      setProductoId(id);
      setCodigo(prod.codigo || "");
      setModelos({
        glb: { existente: prod.modelo_glb || null, nuevo: null, quitar: false },
        usdz: { existente: prod.modelo_usdz || null, nuevo: null, quitar: false },
      });
      paso("Producto guardado");

      // 2 ─ Eliminaciones pendientes
      const borrar = async (tipo, url, ids) => {
        const quedan = [];
        for (const pk of ids) {
          const r = await apiFetch(`${url}${pk}/`, { method: "DELETE" });
          if (!r.ok && r.status !== 404) { quedan.push(pk); fallos.push(`No se pudo quitar ${tipo}.`); }
          paso(`Quitando ${tipo}…`);
        }
        return quedan;
      };
      elim = {
        fotos: await borrar("una foto", `${BASE}/imagenproducto/`, elim.fotos),
        planos: await borrar("un plano", `${BASE}/imagendimension/`, elim.planos),
        colores: await borrar("un color", `${BASE}/colores/`, elim.colores),
      };

      // 3 ─ Colores y sus fotos
      const subidos = [];
      for (const color of cs) {
        if (!color.nombre.trim() && !color.fotos.length && !color.id) { paso("…"); continue; } // color vacío: se descarta
        if (!color.nombre.trim()) color.nombre = "Único";
        const cambio = !color.id || !color.orig || color.orig.nombre !== color.nombre || color.orig.codigo_hex !== color.codigo_hex || color.muestraNueva;
        if (cambio) {
          const cfd = new FormData();
          cfd.append("producto", id);
          cfd.append("nombre", color.nombre.trim());
          cfd.append("codigo_hex", color.codigo_hex || "");
          if (color.muestraNueva) cfd.append("imagen_file", color.muestraNueva.file);
          const r = await apiFetch(color.id ? `${BASE}/colores/${color.id}/` : `${BASE}/colores/`, { method: color.id ? "PATCH" : "POST", body: cfd });
          if (!r.ok) {
            color.error = await errorMsg(r, "No se pudo guardar el color.");
            fallos.push(`Color «${color.nombre}»: ${color.error}`);
            color.fotos.forEach((f) => { if (!f.id) { f.estado = "error"; f.error = "El color no se guardó"; } });
            subidos.push(color);
            paso(`Color «${color.nombre}» con error`);
            continue;
          }
          const data = await r.json();
          Object.assign(color, {
            id: data.id, error: "", orig: { nombre: data.nombre, codigo_hex: data.codigo_hex || "" },
            codigo_hex: data.codigo_hex || "", muestraUrl: data.imagen_url || color.muestraUrl, muestraNueva: null,
          });
        }
        paso(`Color «${color.nombre}» guardado`);

        let n = 0;
        const pendientes = color.fotos.filter((f) => !f.id).length;
        for (let i = 0; i < color.fotos.length; i += 1) {
          const foto = color.fotos[i];
          const orden = i + 1;
          if (foto.id) {
            if (foto.ordenGuardado !== orden) {
              const r = await apiFetch(`${BASE}/imagenproducto/${foto.id}/`, { method: "PATCH", body: JSON.stringify({ orden }) });
              if (r.ok) foto.ordenGuardado = orden;
            }
            continue;
          }
          n += 1;
          const textoFoto = `Subiendo foto ${n} de ${pendientes} · ${color.nombre}`;
          setProgreso((p) => ({ ...p, texto: textoFoto }));
          setColores((prev) => prev.map((c) => (c._uid !== color._uid ? c : { ...c, fotos: c.fotos.map((f) => (f._uid === foto._uid ? { ...f, estado: "subiendo" } : f)) })));
          const ifd = new FormData();
          ifd.append("color", color.id);
          ifd.append("imagen_upload", foto.file);
          ifd.append("orden", orden);
          const r = await apiFetch(`${BASE}/imagenproducto/`, { method: "POST", body: ifd });
          if (r.ok) {
            const data = await r.json();
            Object.assign(foto, { id: data.id, url: data.imagen || foto.url, estado: "guardada", error: "", file: null, ordenGuardado: orden });
          } else {
            foto.estado = "error";
            foto.error = await errorMsg(r, "No se pudo subir la foto.");
            fallos.push(`Foto de «${color.nombre}»: ${foto.error}`);
          }
          paso(`Foto ${n} de ${pendientes} · ${color.nombre}`);
        }
        subidos.push(color);
      }
      cs = subidos;

      // 4 ─ Planos técnicos
      for (let i = 0; i < ps.length; i += 1) {
        const plano = ps[i];
        const orden = i + 1;
        if (plano.id) {
          if (plano.descGuardada !== plano.descripcion || plano.ordenGuardado !== orden) {
            const r = await apiFetch(`${BASE}/imagendimension/${plano.id}/`, { method: "PATCH", body: JSON.stringify({ descripcion: plano.descripcion, orden }) });
            if (r.ok) Object.assign(plano, { descGuardada: plano.descripcion, ordenGuardado: orden });
          }
          continue;
        }
        const textoPlano = `Subiendo plano ${orden}…`;
        setProgreso((p) => ({ ...p, texto: textoPlano }));
        const pfd = new FormData();
        pfd.append("producto", id);
        pfd.append("imagen_upload", plano.file);
        pfd.append("descripcion", plano.descripcion || "");
        pfd.append("orden", orden);
        const r = await apiFetch(`${BASE}/imagendimension/`, { method: "POST", body: pfd });
        if (r.ok) {
          const data = await r.json();
          Object.assign(plano, { id: data.id, url: data.imagen || plano.url, estado: "guardada", error: "", file: null, descGuardada: plano.descripcion, ordenGuardado: orden });
        } else {
          plano.estado = "error";
          plano.error = await errorMsg(r, "No se pudo subir el plano.");
          fallos.push(`Plano ${orden}: ${plano.error}`);
        }
        paso(`Plano ${orden}`);
      }

      setColores(cs.length ? cs : [colorVacio()]);
      setPlanos(ps);
      setEliminados(elim);
      onSaved();

      if (fallos.length) {
        setSucio(true);
        setErrores({ general: `El producto se guardó, pero ${fallos.length} elemento(s) fallaron (marcados en rojo). Pulsa «Guardar» otra vez para reintentar solo esos.`, detalle: fallos });
        toast(`Se guardó con ${fallos.length} error(es). Revisa los marcados en rojo.`, "error", 8000);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setSucio(false);
      toast(item || productoId ? "Producto guardado." : "Producto creado.", "success");
      if (modo === "volver") onBack();
      else if (modo === "nuevo") onNuevo();
    } catch (err) {
      console.error(err);
      toast("Se perdió la conexión con el servidor. Revisa tu internet y vuelve a guardar: no se duplicará el producto.", "error", 8000);
    } finally {
      setSaving(false);
      setProgreso(null);
    }
  };

  // ── Vista previa ──
  const portada = colores.flatMap((c) => c.fotos)[0]?.url || null;
  const catNombre = categorias.find((c) => String(c.id) === String(form.categoria))?.nombre;
  const totalFotos = colores.reduce((s, c) => s + c.fotos.length, 0);
  const err = (k) => errores[k] && <small className="pf-error">{errores[k]}</small>;

  return (
    <div className="pf">
      <div className="pf-top">
        <button type="button" className="pf-back" onClick={volver}>← Productos</button>
        <div className="pf-title">
          <h2>{productoId ? form.nombre || "Editar producto" : "Nuevo producto"}</h2>
          {codigo && <span className="pa-tag">{codigo}</span>}
          {sucio && <span className="pa-tag pa-tag--accent">Cambios sin guardar</span>}
        </div>
      </div>

      {errores.general && (
        <div className="pf-alert">
          <strong>{errores.general}</strong>
          {errores.detalle && <ul>{errores.detalle.map((d, i) => <li key={i}>{d}</li>)}</ul>}
        </div>
      )}

      <div className="pf-grid">
        <div className="pf-col">
          <Card titulo="Información básica">
            <label className="pf-field">
              <span>Nombre *</span>
              <input value={form.nombre} onChange={(e) => setField("nombre", e.target.value)} placeholder="Ej: Silla Artis" maxLength={150} />
              {err("nombre")}
            </label>
            <label className="pf-field">
              <span>Descripción</span>
              <textarea value={form.descripcion} onChange={(e) => setField("descripcion", e.target.value)} rows={4}
                placeholder="Materiales, inspiración, cuidados… Es lo que verá el cliente." />
              {err("descripcion")}
            </label>
            <div className="pf-row">
              <label className="pf-field">
                <span>Precio (COP) *</span>
                <input type="number" min="0" step="1" inputMode="numeric" value={form.precio} onChange={(e) => setField("precio", e.target.value)} placeholder="1250000" />
                {form.precio && Number(form.precio) > 0 && <small className="pf-hint">{formatCOP(form.precio)}</small>}
                {err("precio")}
              </label>
              <label className="pf-field">
                <span>Unidades en stock</span>
                <input type="number" min="0" step="1" value={form.stock} onChange={(e) => setField("stock", e.target.value)} />
                <small className="pf-hint">Con 0 se muestra como agotado.</small>
                {err("stock")}
              </label>
            </div>
            <div className="pf-field">
              <span>Categoría *</span>
              {nuevaCategoria === null ? (
                <div className="pf-inline">
                  <select value={form.categoria} onChange={(e) => setField("categoria", e.target.value)}>
                    <option value="">Elige una categoría…</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                  <button type="button" className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => setNuevaCategoria("")}>+ Nueva</button>
                </div>
              ) : (
                <div className="pf-inline">
                  <input autoFocus value={nuevaCategoria} onChange={(e) => setNuevaCategoria(e.target.value)} placeholder="Nombre de la nueva categoría"
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); crearCategoria(); } if (e.key === "Escape") setNuevaCategoria(null); }} />
                  <button type="button" className="pa-btn pa-btn--primary pa-btn--sm" onClick={crearCategoria}>Crear</button>
                  <button type="button" className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => setNuevaCategoria(null)}>Cancelar</button>
                </div>
              )}
              {err("categoria")}
            </div>
          </Card>

          <Card titulo="Colores y fotos"
            subtitulo="Arrastra varias fotos a la vez. La primera de cada color es la portada; ordénalas con ◀ ▶. Se optimizan solas antes de subir.">
            {colores.map((color, ci) => (
              <div key={color._uid} className={`pf-color ${color.error ? "has-error" : ""}`}>
                <div className="pf-color-head">
                  <input type="color" value={/^#[0-9a-f]{6}$/i.test(color.codigo_hex) ? color.codigo_hex : "#cccccc"}
                    onChange={(e) => updColor(color._uid, { codigo_hex: e.target.value })} title="Color de la muestra" />
                  <input className="pf-color-name" value={color.nombre} placeholder={colores.length > 1 ? `Color ${ci + 1} (ej: Natural)` : "Nombre del color (ej: Natural)"}
                    onChange={(e) => updColor(color._uid, { nombre: e.target.value })} />
                  <div className="pf-swatch" title="Foto de la muestra del color (opcional)">
                    {(color.muestraNueva?.preview || color.muestraUrl)
                      ? <img src={color.muestraNueva?.preview || color.muestraUrl} alt="" />
                      : <span>Muestra</span>}
                    <Dropzone compacto multiple={false} texto="" onFiles={(f) => elegirMuestra(color._uid, f)} />
                  </div>
                  <button type="button" className="pa-action pa-action--del" title="Quitar color" onClick={() => quitarColor(color)}>🗑</button>
                </div>
                {color.error && <small className="pf-error">{color.error}</small>}
                <div className="pf-thumbs">
                  {color.fotos.map((foto, i) => (
                    <FotoThumb key={foto._uid} src={foto.url} estado={foto.estado} error={foto.error}
                      etiqueta={i === 0 ? "Portada" : null}
                      puedeIzq={i > 0} puedeDer={i < color.fotos.length - 1}
                      onMover={(dir) => moverFoto(color._uid, i, dir)}
                      onQuitar={() => quitarFoto(color._uid, foto)} />
                  ))}
                  <Dropzone onFiles={(f) => agregarFotos(color._uid, f)}
                    texto={color.fotos.length ? "Añadir más fotos" : "Arrastra fotos aquí o haz clic"}
                    ayuda="JPG, PNG o WEBP" />
                </div>
              </div>
            ))}
            <button type="button" className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => { setColores((cs) => [...cs, colorVacio()]); marcar(); }}>
              + Agregar otro color
            </button>
          </Card>
        </div>

        <div className="pf-col pf-col--side">
          <Card titulo="Vista previa" subtitulo="Así aparecerá en el catálogo">
            <div className="pf-preview">
              <div className="pf-preview-img">
                {portada ? <img src={portada} alt="" /> : <span>Sin foto todavía</span>}
              </div>
              <div className="pf-preview-body">
                <small>{catNombre || "Sin categoría"}</small>
                <strong>{form.nombre || "Nombre del producto"}</strong>
                <span>{form.precio ? formatCOP(form.precio) : "$0"}</span>
                <StockBadge stock={form.stock} />
              </div>
            </div>
            <ul className="pf-checklist">
              <li className={form.nombre && form.precio && form.categoria ? "ok" : ""}>Nombre, precio y categoría</li>
              <li className={totalFotos ? "ok" : ""}>{totalFotos ? `${totalFotos} foto(s)` : "Al menos una foto"}</li>
              <li className={form.descripcion.trim() ? "ok" : ""}>Descripción</li>
              <li className={form.alto || form.ancho ? "ok" : ""}>Medidas</li>
            </ul>
          </Card>

          <Card titulo="Medidas">
            <div className="pf-row pf-row--3">
              {[["alto", "Alto (cm)"], ["ancho", "Ancho (cm)"], ["profundidad", "Fondo (cm)"], ["peso", "Peso (kg)"]].map(([k, l]) => (
                <label key={k} className="pf-field">
                  <span>{l}</span>
                  <input type="number" min="0" step="0.1" value={form[k]} onChange={(e) => setField(k, e.target.value)} placeholder="—" />
                  {err(k)}
                </label>
              ))}
            </div>
            <label className="pf-field">
              <span>Material</span>
              <input value={form.material} onChange={(e) => setField("material", e.target.value)} placeholder="Ej: Madera de teca, cuero natural" maxLength={200} />
            </label>
          </Card>

          <Card titulo="Planos técnicos" subtitulo="Imágenes con las medidas del producto">
            {planos.length > 0 && (
              <div className="pf-planos">
                {planos.map((p, i) => (
                  <div key={p._uid} className="pf-plano">
                    <FotoThumb src={p.url} estado={p.estado} error={p.error} contain
                      puedeIzq={i > 0} puedeDer={i < planos.length - 1}
                      onMover={(dir) => moverPlano(i, dir)} onQuitar={() => quitarPlano(p)} />
                    <input value={p.descripcion} placeholder="Ej: Vista frontal" maxLength={100}
                      onChange={(e) => { const v = e.target.value; setPlanos((ps) => ps.map((x) => (x._uid === p._uid ? { ...x, descripcion: v } : x))); marcar(); }} />
                  </div>
                ))}
              </div>
            )}
            <Dropzone onFiles={agregarPlanos} texto="Arrastra los planos aquí" ayuda="JPG, PNG o WEBP" />
          </Card>

          <Card titulo="Modelo 3D y realidad aumentada" subtitulo={`Opcional · máximo ${LIMITE_MB} MB por archivo`}>
            <ModeloSlot etiqueta="GLB" ayuda="Web y Android" extension=".glb" toast={toast}
              valor={modelos.glb} onChange={(v) => { setModelos((m) => ({ ...m, glb: v })); marcar(); }} />
            <ModeloSlot etiqueta="USDZ" ayuda="iPhone / iPad" extension=".usdz" toast={toast}
              valor={modelos.usdz} onChange={(v) => { setModelos((m) => ({ ...m, usdz: v })); marcar(); }} />
          </Card>
        </div>
      </div>

      <div className="pf-savebar">
        <div className="pf-progress">
          {progreso ? (
            <>
              <div className="pf-progress-bar"><span style={{ width: `${progreso.pct}%` }} /></div>
              <small>{progreso.texto}</small>
            </>
          ) : (
            <small>{sucio ? "Tienes cambios sin guardar." : productoId ? "Todo guardado." : "Completa los campos con * y guarda."}</small>
          )}
        </div>
        <div className="pf-savebar-actions">
          <button type="button" className="pa-btn pa-btn--ghost" disabled={saving} onClick={volver}>Cancelar</button>
          <button type="button" className="pa-btn pa-btn--ghost" disabled={saving} onClick={() => guardar("nuevo")}>Guardar y crear otro</button>
          <button type="button" className="pa-btn pa-btn--ghost" disabled={saving} onClick={() => guardar("seguir")}>Guardar</button>
          <button type="button" className="pa-btn pa-btn--primary" disabled={saving} onClick={() => guardar("volver")}>
            {saving ? "Guardando…" : "Guardar y volver"}
          </button>
        </div>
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
  const [formKey, setFormKey] = useState(0);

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
    return (
      <ProductForm key={formKey} item={editItem} toast={toast}
        onBack={() => { setView("list"); setEditItem(null); window.scrollTo({ top: 0 }); }}
        onSaved={() => load()}
        onNuevo={() => { setEditItem(null); setFormKey((k) => k + 1); window.scrollTo({ top: 0 }); }} />
    );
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
   CATEGORÍAS (con imagen para la página de inicio)
   ═══════════════════════════════════════════════════════════ */
const CategoriaModal = ({ item, onClose, onSaved, toast }) => {
  useEscape(onClose);
  const [form, setForm] = useState({
    nombre: item?.nombre || "",
    descripcion: item?.descripcion || "",
    mostrar_en_inicio: item?.mostrar_en_inicio ?? true,
    orden: item?.orden ?? 0,
  });
  const [imagen, setImagen] = useState(null); // { file, preview }
  const [quitar, setQuitar] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => () => { if (imagen) URL.revokeObjectURL(imagen.preview); }, [imagen]);

  const elegir = async (files) => {
    const [l] = await prepararFotos(files.slice(0, 1), toast);
    if (l) { setImagen(l); setQuitar(false); }
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) { toast("Escribe el nombre de la categoría.", "error"); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("nombre", form.nombre.trim());
      fd.append("descripcion", form.descripcion.trim());
      fd.append("mostrar_en_inicio", form.mostrar_en_inicio ? "true" : "false");
      fd.append("orden", String(Math.max(0, parseInt(form.orden, 10) || 0)));
      if (imagen) fd.append("imagen_file", imagen.file);
      else if (quitar) fd.append("quitar_imagen", "true");
      const res = await apiFetch(item ? `${BASE}/categorias/${item.id}/` : `${BASE}/categorias/`, { method: item ? "PATCH" : "POST", body: fd });
      if (!res.ok) { toast(await errorMsg(res, "No se pudo guardar la categoría."), "error", 7000); return; }
      toast(item ? "Categoría actualizada." : "Categoría creada.", "success");
      onSaved();
    } catch { toast("No se pudo conectar con el servidor.", "error"); }
    finally { setSaving(false); }
  };

  const actual = imagen?.preview || (!quitar && item?.imagen) || null;

  return (
    <div className="pa-overlay" onClick={onClose}>
      <div className="pa-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pa-modal-header">
          <h3>{item ? "Editar categoría" : "Nueva categoría"}</h3>
          <button className="pa-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <form className="pa-modal-form" onSubmit={guardar}>
          <label className="pa-field">
            <span>Nombre *</span>
            <input value={form.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Ej: Sillas de barra" maxLength={100} />
          </label>
          <label className="pa-field">
            <span>Descripción</span>
            <textarea value={form.descripcion} onChange={(e) => set("descripcion", e.target.value)} />
          </label>
          <div className="pa-field">
            <span>Imagen de la tarjeta en el inicio</span>
            <div className="cat-img-edit">
              <div className="cat-img-preview">
                {actual ? <img src={actual} alt="" /> : <span>Sin imagen</span>}
              </div>
              <div className="cat-img-actions">
                <Dropzone multiple={false} onFiles={elegir} texto={actual ? "Cambiar imagen" : "Subir imagen"} ayuda="Vertical se ve mejor (ej. 800×1000)" />
                {actual && <button type="button" className="pf-link danger" onClick={() => { setImagen(null); setQuitar(true); }}>Quitar imagen</button>}
              </div>
            </div>
          </div>
          <div className="pf-row">
            <label className="pa-check">
              <input type="checkbox" checked={form.mostrar_en_inicio} onChange={(e) => set("mostrar_en_inicio", e.target.checked)} />
              <span>Mostrar en la página de inicio</span>
            </label>
            <label className="pa-field">
              <span>Orden</span>
              <input type="number" min="0" value={form.orden} onChange={(e) => set("orden", e.target.value)} />
            </label>
          </div>
          <div className="pa-modal-actions">
            <button type="button" className="pa-btn pa-btn--ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="pa-btn pa-btn--primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const CategoriaSection = ({ section, toast }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setRows(await fetchList(section.endpoint)); }
    catch { toast("Error al cargar las categorías.", "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const handleDelete = async (cat) => {
    try {
      const res = await apiFetch(`${section.endpoint}${cat.id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(await errorMsg(res, "No se pudo eliminar la categoría."));
      toast("Categoría eliminada.", "success");
      load();
    } catch (e) { toast(e.message, "error", 7000); }
    setConfirmDelete(null);
  };

  const enInicio = rows.filter((r) => r.mostrar_en_inicio);

  return (
    <div className="pa-section">
      <div className={`cat-banner ${enInicio.length ? "is-on" : ""}`}>
        {enInicio.length
          ? <>La página de inicio muestra <strong>{enInicio.length} categoría(s)</strong> con las imágenes de aquí, en el orden indicado.</>
          : <>La página de inicio muestra las <strong>6 tarjetas fijas</strong>. Marca «Mostrar en el inicio» en una categoría para usar tus propias imágenes.</>}
      </div>
      <div className="pa-section-bar">
        <span className="pa-count" style={{ margin: 0, flex: 1 }}>{rows.length} categoría{rows.length !== 1 ? "s" : ""}</span>
        <button className="pa-btn pa-btn--primary" onClick={() => setModal("create")}>+ Nueva categoría</button>
      </div>
      {loading && <div className="pa-state"><div className="pa-spinner" /><span>Cargando…</span></div>}
      {!loading && rows.length === 0 && <div className="pa-state"><span className="pa-state-icon">🏷</span><span>Aún no hay categorías.</span></div>}
      {!loading && rows.length > 0 && (
        <div className="cat-grid">
          {rows.map((cat) => (
            <div key={cat.id} className="cat-card">
              <button type="button" className="cat-card-img" onClick={() => setModal(cat)} title="Editar">
                {cat.imagen ? <img src={cat.imagen} alt={cat.nombre} loading="lazy" /> : <span>Sin imagen<br /><small>Clic para subir una</small></span>}
                {cat.mostrar_en_inicio && <span className="cat-card-badge">En el inicio · #{cat.orden}</span>}
              </button>
              <div className="cat-card-body">
                <strong>{cat.nombre}</strong>
                {cat.descripcion && <p>{cat.descripcion}</p>}
              </div>
              <div className="cat-card-actions">
                <button className="pa-btn pa-btn--ghost pa-btn--sm" onClick={() => setModal(cat)}>Editar</button>
                <button className="pa-action pa-action--del" title="Eliminar" onClick={() => setConfirmDelete(cat)}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {modal && <CategoriaModal item={modal === "create" ? null : modal} toast={toast} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
      {confirmDelete && (
        <Confirm titulo={`¿Eliminar la categoría «${confirmDelete.nombre}»?`}
          mensaje="Solo se puede eliminar si no tiene productos. Si tiene, muévelos antes a otra categoría."
          onConfirm={() => handleDelete(confirmDelete)} onCancel={() => setConfirmDelete(null)} />
      )}
    </div>
  );
};

/* ─── Estado del correo + correo de prueba ───────────────── */
const CorreoCard = ({ toast }) => {
  const [estado, setEstado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    apiFetch(`${BASE}/admin/correo/`).then((r) => (r.ok ? r.json() : null)).then(setEstado).catch(() => setEstado(null));
  }, []);

  const probar = async () => {
    setEnviando(true);
    setResultado(null);
    try {
      const res = await apiFetch(`${BASE}/admin/correo/`, { method: "POST", body: JSON.stringify({}) });
      const data = await res.json().catch(() => ({}));
      if (data.proveedor) setEstado(data);
      if (res.ok && data.enviado) {
        setResultado({ ok: true, texto: `Enviado a ${data.destino}. Revisa tu bandeja (y la carpeta de spam).` });
        toast("Correo de prueba enviado.", "success");
      } else {
        setResultado({ ok: false, texto: data.error || data.detail || `El servidor respondió ${res.status}.` });
      }
    } catch {
      setResultado({ ok: false, texto: "No se pudo conectar con el servidor." });
    } finally { setEnviando(false); }
  };

  return (
    <div className="pa-card">
      <div className="pa-card-head"><h2>Correo</h2>
        {estado && <span className={`pa-tag ${estado.listo ? "pa-tag--ok" : "pa-tag--warn"}`}>{estado.listo ? "Configurado" : "Revisar"}</span>}
      </div>
      {!estado ? <p className="pa-muted">Cargando…</p> : (
        <>
          <div className="pa-kv"><span>Proveedor</span><span>{estado.proveedor}</span></div>
          <div className="pa-kv"><span>Remitente</span><span>{estado.remitente}</span></div>
          <div className="pa-kv"><span>Avisos a</span><span>{estado.avisos_a || "—"}</span></div>
          {estado.problema && <p className="pf-warn-text" style={{ marginTop: 8 }}>{estado.problema}</p>}
        </>
      )}
      <button className="pa-btn pa-btn--ghost pa-btn--sm" style={{ marginTop: 12 }} onClick={probar} disabled={enviando}>
        {enviando ? "Enviando…" : "✉ Enviarme un correo de prueba"}
      </button>
      {resultado && <p className={resultado.ok ? "pf-ok-text" : "pf-error"} style={{ marginTop: 8 }}>{resultado.texto}</p>}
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

        <CorreoCard toast={toast} />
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
    key: "categorias", label: "Categorías", icon: "🏷", descripcion: "Agrupan los productos y forman las tarjetas de la página de inicio",
    endpoint: `${BASE}/categorias/`, isCategoria: true,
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
                  : current.isCategoria
                    ? <CategoriaSection key={`${active}-${reloadKey}`} {...props} />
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