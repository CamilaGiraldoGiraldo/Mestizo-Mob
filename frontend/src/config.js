// ─────────────────────────────────────────────────────────────
// URL del backend
//  - `npm start`     → usa .env.development  (http://127.0.0.1:8000)
//  - `npm run build` → usa .env.production   (Render)
//  - Si no hay variable: localhost usa el backend local; si no, Render.
// ─────────────────────────────────────────────────────────────
const RENDER_API = "https://mestizo-api.onrender.com";

const esLocal =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const API_URL = (
  process.env.REACT_APP_API_URL?.trim() ||
  (esLocal ? "http://127.0.0.1:8000" : RENDER_API)
).replace(/\/+$/, "");

export const API = `${API_URL}/api`;
export const AUTH = `${API_URL}/usuario/auth`;

export const WOMPI_PUBLIC_KEY =
  process.env.REACT_APP_WOMPI_PUBLIC_KEY?.trim() || "pub_test_oXXEBOomillions";

export const CLOUDINARY_CLOUD =
  process.env.REACT_APP_CLOUDINARY_CLOUD?.trim() || "de8ra2czm";

// Acepta tanto arrays como respuestas paginadas de DRF ({ results: [...] })
export const toList = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

// Convierte cualquier error de DRF en un mensaje legible
export const errorMessage = (data, fallback = "Ocurrió un error. Intenta de nuevo.") => {
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.error) return String(data.error);
  if (data.detail) return String(data.detail);
  if (data.mensaje) return String(data.mensaje);
  const valores = Object.values(data).flat().filter((v) => typeof v === "string");
  return valores.length ? valores.join(" · ") : fallback;
};

// fetch + JSON con mensajes de error claros (incluye el "arranque en frío" de Render)
export async function fetchJSON(url, options = {}) {
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new Error(
      "No se pudo conectar con el servidor. Si es la primera visita del día puede tardar unos segundos en despertar; intenta de nuevo."
    );
  }
  let data = null;
  const texto = await res.text();
  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const err = new Error(errorMessage(data, `Error ${res.status}`));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const formatCOP = (precio) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(precio) || 0);
