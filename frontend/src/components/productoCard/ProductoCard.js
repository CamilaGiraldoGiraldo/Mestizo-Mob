import React, { useState } from "react";
import "../productos/productos.css";
import { useCart } from "../../context/CartContext";
import { useNavigate } from "react-router-dom";
import { formatCOP } from "../../config";

export default function ProductoCard({ producto, index = 0 }) {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [cargada, setCargada] = useState(false);
  const [agregado, setAgregado] = useState(false);

  const color = producto.colores?.[0];
  const imagenes = color?.imagenes || [];
  const img1 = imagenes[0]?.imagen;
  const img2 = imagenes[1]?.imagen;
  const agotado = Number(producto.stock) === 0;
  const listo = cargada || !img1;

  const handleAdd = (e) => {
    e.stopPropagation();
    if (agotado) return;
    addToCart({
      id: producto.id,
      nombre: producto.nombre,
      precio: Number(producto.precio),
      imagen: img1,
      cantidad: 1,
      color: color?.nombre,
    });
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1400);
  };

  const abrir = () => navigate(`/producto/${producto.id}`);

  return (
    <article
      className="producto-card"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      onClick={abrir}
      onKeyDown={(e) => e.key === "Enter" && abrir()}
      tabIndex={0}
      role="link"
      aria-label={`${producto.nombre}, ${formatCOP(producto.precio)}`}
    >
      <div className={`producto-img-container ${listo ? "is-loaded" : "skeleton"}`}>
        {img1 ? (
          <img
            src={img1}
            alt={producto.nombre}
            className="img main-img"
            loading="lazy"
            decoding="async"
            onLoad={() => setCargada(true)}
            onError={() => setCargada(true)}
          />
        ) : (
          <div className="producto-sin-imagen">
            <span>Mestizo</span>
          </div>
        )}

        {img2 && (
          <img src={img2} alt="" aria-hidden="true" className="img hover-img" loading="lazy" decoding="async" />
        )}

        {agotado && <div className="out-stock">Agotado</div>}

        {producto.colores?.length > 1 && (
          <div className="card-swatches" aria-label={`${producto.colores.length} colores`}>
            {producto.colores.slice(0, 4).map((c) => (
              <span
                key={c.id ?? c.nombre}
                title={c.nombre}
                style={
                  c.imagen_url
                    ? { backgroundImage: `url(${c.imagen_url})` }
                    : { background: c.codigo_hex || "#ccc" }
                }
              />
            ))}
            {producto.colores.length > 4 && <em>+{producto.colores.length - 4}</em>}
          </div>
        )}
      </div>

      <div className="producto-info">
        <div className="categoria">{producto.categoria_nombre}</div>
        <h3>{producto.nombre}</h3>
        <div className="precio">{formatCOP(producto.precio)}</div>

        <button
          className={`btn-carrito ${agregado ? "is-added" : ""}`}
          onClick={handleAdd}
          disabled={agotado}
        >
          {agotado ? "Sin stock" : agregado ? "✓ Añadido" : "Añadir al carrito"}
        </button>
      </div>
    </article>
  );
}
