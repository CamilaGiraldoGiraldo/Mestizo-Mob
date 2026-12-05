import { Link, useNavigate, useParams } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiChevronLeft, FiChevronRight, FiX, FiCheck, FiMessageCircle } from "react-icons/fi";
import { getProducto, getProductoCache } from "../productos/productos";
import { useCart } from "../../context/CartContext";
import { formatCOP } from "../../config";
import "@google/model-viewer";
import "./DetalleProducto.css";

const WHATSAPP = "573014172170";

function DetalleSkeleton() {
  return (
    <div className="dp-wrapper" aria-busy="true">
      <div className="dp-hero">
        <div className="dp-galeria">
          <div className="dp-img-principal skeleton" />
        </div>
        <div className="dp-info">
          <span className="dp-skel skeleton" style={{ width: "30%" }} />
          <span className="dp-skel skeleton" style={{ width: "80%", height: 30 }} />
          <span className="dp-skel skeleton" style={{ width: "40%", height: 20 }} />
          <span className="dp-skel skeleton" style={{ width: "100%", height: 70 }} />
          <span className="dp-skel skeleton" style={{ width: "100%", height: 46 }} />
        </div>
      </div>
    </div>
  );
}

export default function DetalleProducto() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, openCart } = useCart();

  const [producto, setProducto] = useState(() => getProductoCache(id));
  const [estado, setEstado] = useState(producto ? "ok" : "cargando");
  const [cantidad, setCantidad] = useState(1);
  const [imagenIndex, setImagenIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [mostrarAR, setMostrarAR] = useState(false);
  const [colorSeleccionado, setColorSeleccionado] = useState(null);
  const [agregado, setAgregado] = useState(false);
  const touchX = useRef(null);

  useEffect(() => {
    let activo = true;
    const cache = getProductoCache(id);
    if (cache) {
      setProducto(cache);
      setEstado("ok");
    } else {
      setEstado("cargando");
    }
    getProducto(id)
      .then((data) => {
        if (!activo) return;
        setProducto(data);
        setEstado("ok");
      })
      .catch((err) => {
        if (!activo || cache) return;
        setEstado(err.status === 404 ? "no-existe" : "error");
      });
    return () => { activo = false; };
  }, [id]);

  // Al cargar un producto: primer color e imagen
  useEffect(() => {
    if (!producto) return;
    setColorSeleccionado(producto.colores?.[0] || null);
    setImagenIndex(0);
    setCantidad(1);
    document.title = `${producto.nombre} · Mestizo Mobiliario`;
    return () => { document.title = "Mestizo Mobiliario"; };
  }, [producto?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const imagenes = colorSeleccionado?.imagenes?.length
    ? colorSeleccionado.imagenes
    : producto?.colores?.find((c) => c.imagenes?.length)?.imagenes || [];
  const imagenActiva = imagenes[imagenIndex]?.imagen;

  const siguienteImagen = useCallback(
    () => setImagenIndex((prev) => (imagenes.length ? (prev + 1) % imagenes.length : 0)),
    [imagenes.length]
  );
  const anteriorImagen = useCallback(
    () => setImagenIndex((prev) => (imagenes.length ? (prev - 1 + imagenes.length) % imagenes.length : 0)),
    [imagenes.length]
  );

  // Teclado en pantalla completa
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setFullscreen(false);
      if (e.key === "ArrowRight") siguienteImagen();
      if (e.key === "ArrowLeft") anteriorImagen();
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
    };
  }, [fullscreen, siguienteImagen, anteriorImagen]);

  if (estado === "cargando") return <DetalleSkeleton />;

  if (estado === "no-existe" || estado === "error" || !producto) {
    return (
      <div className="dp-estado page-enter">
        <h2>{estado === "error" ? "No pudimos cargar este producto" : "Este producto ya no está disponible"}</h2>
        <p>
          {estado === "error"
            ? "Revisa tu conexión e inténtalo de nuevo."
            : "Puede que se haya agotado o retirado del catálogo."}
        </p>
        <div className="dp-estado-acciones">
          {estado === "error" && (
            <button className="dp-btn-ar" onClick={() => window.location.reload()}>Reintentar</button>
          )}
          <button className="dp-btn-add" onClick={() => navigate("/productos")}>Ver productos</button>
        </div>
      </div>
    );
  }

  const stock = Number(producto.stock);
  const agotado = stock === 0;
  const maxCantidad = stock > 0 ? stock : 1;

  const seleccionarColor = (color) => {
    setColorSeleccionado(color);
    setImagenIndex(0);
  };

  const handleAdd = () => {
    addToCart({
      id: producto.id,
      nombre: producto.nombre,
      precio: Number(producto.precio),
      imagen: imagenes[0]?.imagen || imagenActiva,
      cantidad,
      color: colorSeleccionado?.nombre,
    });
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1800);
  };

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 45) (dx < 0 ? siguienteImagen : anteriorImagen)();
    touchX.current = null;
  };

  const dimensionesList = [
    { label: "Alto", valor: producto.alto, unidad: "cm" },
    { label: "Ancho", valor: producto.ancho, unidad: "cm" },
    { label: "Profundidad", valor: producto.profundidad, unidad: "cm" },
    { label: "Peso", valor: producto.peso, unidad: "kg" },
    { label: "Material", valor: producto.material, unidad: "" },
  ].filter((d) => d.valor);

  const tieneDimensiones = dimensionesList.length > 0 || producto.imagenes_dimensiones?.length > 0;
  const imagenesSecundarias = imagenes.slice(1, 3);
  const mensajeWA = encodeURIComponent(
    `Hola Mestizo, me interesa "${producto.nombre}"${colorSeleccionado ? ` en color ${colorSeleccionado.nombre}` : ""}. ¿Me pueden dar más información?`
  );

  return (
    <div className="dp-wrapper">

      {/* Migas de pan */}
      <nav className="dp-breadcrumb" aria-label="Ruta">
        <Link to="/productos">Productos</Link>
        {producto.categoria_nombre && (
          <>
            <span>/</span>
            <Link to={`/productos?categoria=${encodeURIComponent(producto.categoria_nombre)}`}>
              {producto.categoria_nombre}
            </Link>
          </>
        )}
        <span>/</span>
        <em>{producto.nombre}</em>
      </nav>

      {/* ══ HERO ══ */}
      <div className="dp-hero">

        {/* Galería izquierda */}
        <div className="dp-galeria">
          <div className="dp-img-principal" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {imagenes.length > 1 && (
              <button className="dp-nav left" onClick={anteriorImagen} aria-label="Imagen anterior">
                <FiChevronLeft />
              </button>
            )}
            {imagenActiva ? (
              <img
                key={imagenActiva}
                src={imagenActiva}
                alt={producto.nombre}
                onClick={() => setFullscreen(true)}
              />
            ) : (
              <div className="dp-sin-imagen">Mestizo</div>
            )}
            {imagenes.length > 1 && (
              <button className="dp-nav right" onClick={siguienteImagen} aria-label="Imagen siguiente">
                <FiChevronRight />
              </button>
            )}
            {imagenes.length > 1 && (
              <div className="dp-dots">
                {imagenes.map((_, i) => (
                  <button
                    key={i}
                    className={i === imagenIndex ? "activa" : ""}
                    onClick={() => setImagenIndex(i)}
                    aria-label={`Ver imagen ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

          {imagenes.length > 1 && (
            <div className="dp-miniaturas">
              {imagenes.map((img, i) => (
                <button
                  key={i}
                  className={`dp-mini ${i === imagenIndex ? "activa" : ""}`}
                  onClick={() => setImagenIndex(i)}
                  aria-label={`Vista ${i + 1}`}
                >
                  <img src={img.imagen} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info derecha */}
        <div className="dp-info">
          <span className="dp-categoria">{producto.categoria_nombre}</span>
          <h1 className="dp-nombre">{producto.nombre}</h1>
          <p className="dp-precio">{formatCOP(producto.precio)}</p>

          <span className={`dp-stock ${agotado ? "agotado" : stock <= 3 ? "pocas" : ""}`}>
            <i />
            {agotado ? "Agotado — disponible por encargo" : stock <= 3 ? `¡Últimas ${stock} unidades!` : "Disponible"}
          </span>

          {producto.colores?.length > 0 && (
            <div className="dp-colores-wrap">
              <span className="dp-colores-label">
                Color{colorSeleccionado && <strong> · {colorSeleccionado.nombre}</strong>}
              </span>
              <div className="dp-colores">
                {producto.colores.map((color, i) => (
                  <button
                    key={color.id ?? i}
                    className={`dp-color-btn ${colorSeleccionado?.nombre === color.nombre ? "activo" : ""}`}
                    style={!color.imagen_url ? { background: color.codigo_hex || "#ccc" } : {}}
                    onClick={() => seleccionarColor(color)}
                    title={color.nombre}
                    aria-label={`Color ${color.nombre}`}
                    aria-pressed={colorSeleccionado?.nombre === color.nombre}
                  >
                    {color.imagen_url && <img src={color.imagen_url} alt="" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="dp-descripcion">{producto.descripcion}</p>

          <div className="dp-acciones">
            <div className="dp-cantidad">
              <button onClick={() => setCantidad(Math.max(1, cantidad - 1))} disabled={cantidad <= 1} aria-label="Menos">−</button>
              <span aria-live="polite">{cantidad}</span>
              <button
                onClick={() => setCantidad(Math.min(maxCantidad, cantidad + 1))}
                disabled={agotado || cantidad >= maxCantidad}
                aria-label="Más"
              >
                +
              </button>
            </div>
            <button
              className={`dp-btn-add ${agregado ? "is-added" : ""}`}
              onClick={handleAdd}
              disabled={agotado}
            >
              {agotado ? "Agotado" : agregado ? <><FiCheck /> Añadido</> : "Añadir al carrito"}
            </button>
          </div>

          {agregado && (
            <button className="dp-ver-carrito" onClick={openCart}>Ver carrito y finalizar compra →</button>
          )}

          <a
            className="dp-btn-wa"
            href={`https://wa.me/${WHATSAPP}?text=${mensajeWA}`}
            target="_blank"
            rel="noreferrer"
          >
            <FiMessageCircle /> Pregúntanos por esta pieza
          </a>

          {producto.modelo_glb && (
            <>
              <button className="dp-btn-ar" onClick={() => setMostrarAR(!mostrarAR)}>
                {mostrarAR ? "Ocultar modelo 3D" : "Ver en realidad aumentada"}
              </button>
              {mostrarAR && (
                <div className="dp-visor-ar">
                  <model-viewer
                    src={producto.modelo_glb}
                    ios-src={producto.modelo_usdz || undefined}
                    alt={producto.nombre}
                    ar
                    ar-modes="scene-viewer quick-look webxr"
                    camera-controls
                    auto-rotate
                    shadow-intensity="1"
                  />
                </div>
              )}
            </>
          )}

          {/* Imágenes secundarias en el panel derecho */}
          {imagenesSecundarias.length > 0 && (
            <div className="dp-imgs-sec">
              {imagenesSecundarias.map((img, i) => (
                <button
                  key={i}
                  className={`dp-img-sec-btn ${imagenIndex === i + 1 ? "activa" : ""}`}
                  onClick={() => setImagenIndex(i + 1)}
                  aria-label={`Vista ${i + 2}`}
                >
                  <img src={img.imagen} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ══ DIMENSIONES ══ */}
      {tieneDimensiones && (
        <div className="dp-dimensiones">
          <p className="dp-dim-titulo">Dimensiones</p>
          <div className="dp-dim-body">

            {producto.imagenes_dimensiones?.length > 0 && (
              <div className="dp-planos">
                {producto.imagenes_dimensiones.map((img, i) => (
                  <div key={img.id ?? i} className="dp-plano-card">
                    <img src={img.imagen} alt={img.descripcion || `Plano ${i + 1}`} loading="lazy" />
                    {img.descripcion && <span className="dp-plano-label">{img.descripcion}</span>}
                  </div>
                ))}
              </div>
            )}

            {dimensionesList.length > 0 && (
              <div className="dp-medidas">
                {dimensionesList.map((d, i) => (
                  <div key={i} className="dp-medida-row" style={{ animationDelay: `${i * 60}ms` }}>
                    <span className="dp-medida-key">{d.label}</span>
                    <span className="dp-medida-val">
                      {d.valor}{d.unidad ? ` ${d.unidad}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ FULLSCREEN ══ */}
      {fullscreen && imagenActiva && (
        <div className="dp-fullscreen" onClick={() => setFullscreen(false)} role="dialog" aria-modal="true">
          <button className="dp-fs-close" aria-label="Cerrar"><FiX /></button>
          {imagenes.length > 1 && (
            <button
              className="dp-fs-nav left"
              onClick={(e) => { e.stopPropagation(); anteriorImagen(); }}
              aria-label="Anterior"
            >
              <FiChevronLeft />
            </button>
          )}
          <img
            key={imagenActiva}
            src={imagenActiva}
            alt={producto.nombre}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          />
          {imagenes.length > 1 && (
            <button
              className="dp-fs-nav right"
              onClick={(e) => { e.stopPropagation(); siguienteImagen(); }}
              aria-label="Siguiente"
            >
              <FiChevronRight />
            </button>
          )}
          {imagenes.length > 1 && (
            <span className="dp-fs-count">{imagenIndex + 1} / {imagenes.length}</span>
          )}
        </div>
      )}
    </div>
  );
}
