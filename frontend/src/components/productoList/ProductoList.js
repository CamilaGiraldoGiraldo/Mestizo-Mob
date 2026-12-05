import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiSearch, FiSliders, FiX, FiRefreshCw } from "react-icons/fi";
import ProductoCard from "../productoCard/ProductoCard";
import { getProductos } from "../productos/productos";
import "../productos/productos.css";

const POR_PAGINA = 12;

// "Sillas de Barra" / "sillas-barra" → "sillas barra" (sin tildes, sin conectores)
const normalizar = (txt = "") =>
  txt
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\b(de|del|la|las|el|los|y|para)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const singular = (palabra) => palabra.replace(/(es|s)$/, "");

// Busca la categoría real que corresponde al valor de la URL
const resolverCategoria = (valorURL, categorias) => {
  if (!valorURL) return "Todas";
  const buscado = normalizar(valorURL);
  const tokens = buscado.split(" ").map(singular);

  const exacta = categorias.find((c) => normalizar(c) === buscado);
  if (exacta) return exacta;

  const porTokens = categorias.find((c) => {
    const nombre = normalizar(c).split(" ").map(singular);
    return tokens.every((t) => nombre.includes(t));
  });
  if (porTokens) return porTokens;

  const parcial = categorias.find((c) => normalizar(c).includes(buscado) || buscado.includes(normalizar(c)));
  return parcial || valorURL;
};

const ORDENES = {
  relevancia: { label: "Destacados", fn: null },
  "precio-asc": { label: "Precio: menor a mayor", fn: (a, b) => Number(a.precio) - Number(b.precio) },
  "precio-desc": { label: "Precio: mayor a menor", fn: (a, b) => Number(b.precio) - Number(a.precio) },
  nombre: { label: "Nombre (A–Z)", fn: (a, b) => a.nombre.localeCompare(b.nombre, "es") },
};

function SkeletonCard() {
  return (
    <div className="producto-card producto-card--skeleton" aria-hidden="true">
      <div className="producto-img-container skeleton" />
      <div className="producto-info">
        <span className="skel-line skeleton" style={{ width: "40%" }} />
        <span className="skel-line skeleton" style={{ width: "70%", height: 14 }} />
        <span className="skel-line skeleton" style={{ width: "35%" }} />
      </div>
    </div>
  );
}

export default function ProductoList() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  const [filtroCategoria, setFiltroCategoria] = useState("Todas");
  const [filtroPrecio, setFiltroPrecio] = useState("Todos");
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const [orden, setOrden] = useState("relevancia");
  const [busqueda, setBusqueda] = useState("");

  const [paginaActual, setPaginaActual] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const categoriaURL = searchParams.get("categoria");

  const cargar = useCallback(async (forzar = false) => {
    setCargando(true);
    setError("");
    try {
      setProductos(await getProductos({ forzar }));
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const categorias = useMemo(() => {
    const nombres = productos.map((p) => p.categoria_nombre).filter(Boolean);
    return [...new Set(nombres)].sort((a, b) => a.localeCompare(b, "es"));
  }, [productos]);

  // Sincroniza el filtro con ?categoria= (Landing y menú del header)
  useEffect(() => {
    setFiltroCategoria(resolverCategoria(categoriaURL, categorias));
    setPaginaActual(1);
  }, [categoriaURL, categorias]);

  const cambiarCategoria = (valor) => {
    setFiltroCategoria(valor);
    const params = new URLSearchParams(searchParams);
    if (valor === "Todas") params.delete("categoria");
    else params.set("categoria", valor);
    setSearchParams(params, { replace: true });
  };

  const productosFiltrados = useMemo(() => {
    const q = normalizar(busqueda);
    let lista = productos.filter((p) => {
      if (filtroCategoria !== "Todas" && p.categoria_nombre !== filtroCategoria) return false;

      const precio = Number(p.precio);
      if (filtroPrecio === "low" && precio >= 200000) return false;
      if (filtroPrecio === "mid" && (precio < 200000 || precio > 500000)) return false;
      if (filtroPrecio === "high" && precio <= 500000) return false;

      if (soloDisponibles && Number(p.stock) === 0) return false;

      if (q) {
        const texto = normalizar(`${p.nombre} ${p.categoria_nombre} ${p.material || ""}`);
        if (!q.split(" ").every((t) => texto.includes(t))) return false;
      }
      return true;
    });
    const fn = ORDENES[orden]?.fn;
    if (fn) lista = [...lista].sort(fn);
    return lista;
  }, [productos, filtroCategoria, filtroPrecio, soloDisponibles, busqueda, orden]);

  useEffect(() => {
    setPaginaActual(1);
  }, [filtroCategoria, filtroPrecio, soloDisponibles, busqueda, orden]);

  const totalPaginas = Math.ceil(productosFiltrados.length / POR_PAGINA);
  const productosActuales = productosFiltrados.slice(
    (paginaActual - 1) * POR_PAGINA,
    paginaActual * POR_PAGINA
  );

  const cambiarPagina = (num) => {
    setPaginaActual(num);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filtrosActivos =
    (filtroCategoria !== "Todas") + (filtroPrecio !== "Todos") + soloDisponibles;

  const limpiarFiltros = () => {
    cambiarCategoria("Todas");
    setFiltroPrecio("Todos");
    setSoloDisponibles(false);
    setBusqueda("");
  };

  return (
    <div className="catalogo-wrapper">
      <div className="catalogo-top">
        <div>
          <span className="catalogo-eyebrow">Colección</span>
          <h1>{filtroCategoria !== "Todas" ? filtroCategoria : "Productos"}</h1>
        </div>

        <div className="top-right">
          <label className="catalogo-search">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar piezas…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar productos"
            />
            {busqueda && (
              <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar búsqueda">
                <FiX />
              </button>
            )}
          </label>

          <button
            className={`filter-btn ${mostrarFiltros ? "active" : ""}`}
            onClick={() => setMostrarFiltros(!mostrarFiltros)}
            aria-expanded={mostrarFiltros}
          >
            <FiSliders aria-hidden="true" /> Filtros
            {filtrosActivos > 0 && <span className="filter-count">{filtrosActivos}</span>}
          </button>
        </div>
      </div>

      {/* Píldoras rápidas de categorías */}
      {categorias.length > 1 && (
        <div className="cat-pills" role="tablist" aria-label="Categorías">
          {["Todas", ...categorias].map((cat) => (
            <button
              key={cat}
              role="tab"
              aria-selected={filtroCategoria === cat}
              className={`cat-pill ${filtroCategoria === cat ? "active" : ""}`}
              onClick={() => cambiarCategoria(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className={`filters-collapse ${mostrarFiltros ? "open" : ""}`}>
        <div className="filters-panel">
          <div className="filter-group">
            <label htmlFor="f-cat">Categoría</label>
            <select id="f-cat" value={filtroCategoria} onChange={(e) => cambiarCategoria(e.target.value)}>
              {["Todas", ...categorias].map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="f-precio">Precio</label>
            <select id="f-precio" value={filtroPrecio} onChange={(e) => setFiltroPrecio(e.target.value)}>
              <option value="Todos">Todos</option>
              <option value="low">Menor a $200.000</option>
              <option value="mid">$200.000 – $500.000</option>
              <option value="high">Mayor a $500.000</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="f-orden">Ordenar por</label>
            <select id="f-orden" value={orden} onChange={(e) => setOrden(e.target.value)}>
              {Object.entries(ORDENES).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          <label className="filter-check">
            <input
              type="checkbox"
              checked={soloDisponibles}
              onChange={(e) => setSoloDisponibles(e.target.checked)}
            />
            <span className="filter-check-box" />
            Solo disponibles
          </label>

          {filtrosActivos > 0 && (
            <button className="filter-clear" onClick={limpiarFiltros}>
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {!cargando && !error && (
        <p className="result-count">
          {productosFiltrados.length} {productosFiltrados.length === 1 ? "pieza" : "piezas"}
        </p>
      )}

      <div className="productos-grid">
        {cargando &&
          Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}

        {!cargando && error && (
          <div className="catalogo-estado">
            <p>{error}</p>
            <button className="filter-btn" onClick={() => cargar(true)}>
              <FiRefreshCw aria-hidden="true" /> Reintentar
            </button>
          </div>
        )}

        {!cargando && !error && productosActuales.length > 0 &&
          productosActuales.map((p, i) => <ProductoCard key={p.id} producto={p} index={i} />)}

        {!cargando && !error && productosActuales.length === 0 && (
          <div className="catalogo-estado">
            <p className="no-results">No hay productos con estos filtros</p>
            {(filtrosActivos > 0 || busqueda) && (
              <button className="filter-btn" onClick={limpiarFiltros}>Ver todos</button>
            )}
          </div>
        )}
      </div>

      {totalPaginas > 1 && (
        <nav className="pagination" aria-label="Paginación">
          <button
            className="page-btn page-arrow"
            onClick={() => cambiarPagina(paginaActual - 1)}
            disabled={paginaActual === 1}
            aria-label="Página anterior"
          >
            ‹
          </button>
          {Array.from({ length: totalPaginas }, (_, i) => (
            <button
              key={i}
              className={`page-btn ${paginaActual === i + 1 ? "active" : ""}`}
              onClick={() => cambiarPagina(i + 1)}
              aria-current={paginaActual === i + 1 ? "page" : undefined}
            >
              {i + 1}
            </button>
          ))}
          <button
            className="page-btn page-arrow"
            onClick={() => cambiarPagina(paginaActual + 1)}
            disabled={paginaActual === totalPaginas}
            aria-label="Página siguiente"
          >
            ›
          </button>
        </nav>
      )}
    </div>
  );
}
