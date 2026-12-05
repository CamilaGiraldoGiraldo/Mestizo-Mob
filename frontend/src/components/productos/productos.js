import { API, fetchJSON, toList } from "../../config";

// Caché en memoria: el catálogo se reutiliza al volver de un detalle
let cacheProductos = null;
let cacheTiempo = 0;
const TTL = 2 * 60 * 1000;

export const getProductos = async ({ forzar = false } = {}) => {
  if (!forzar && cacheProductos && Date.now() - cacheTiempo < TTL) return cacheProductos;
  const data = await fetchJSON(`${API}/productos/`);
  cacheProductos = toList(data);
  cacheTiempo = Date.now();
  return cacheProductos;
};

export const getProductoCache = (id) =>
  cacheProductos?.find((p) => String(p.id) === String(id)) || null;

export const getProducto = async (id) => {
  return fetchJSON(`${API}/productos/${encodeURIComponent(id)}/`);
};

export const getCategorias = async () => {
  const data = await fetchJSON(`${API}/categorias/`);
  return toList(data);
};
