import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FiShoppingBag, FiTrash2, FiX } from "react-icons/fi";
import { useCart } from "../../context/CartContext";
import { formatCOP } from "../../config";
import "./CartDrawer.css";

function CartDrawer({ isOpen, close }) {
  const { cart, removeFromCart, increaseQuantity, decreaseQuantity, totalPrice, totalItems } =
    useCart();
  const navigate = useNavigate();

  // Cerrar con Escape y bloquear el scroll del fondo
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
    };
  }, [isOpen, close]);

  const irA = (ruta) => {
    close();
    navigate(ruta);
  };

  return (
    <>
      <div className={`cart-overlay ${isOpen ? "open" : ""}`} onClick={close} />

      <aside
        className={`cart-drawer ${isOpen ? "open" : ""}`}
        aria-hidden={!isOpen}
        aria-label="Carrito de compras"
      >
        <div className="cart-head">
          <div>
            <span className="cart-eyebrow">Tu selección</span>
            <h3 className="cart-title">
              Carrito {totalItems > 0 && <span className="cart-count">{totalItems}</span>}
            </h3>
          </div>
          <button className="close-btn" onClick={close} aria-label="Cerrar carrito">
            <FiX />
          </button>
        </div>

        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">
                <FiShoppingBag />
              </span>
              <p>Tu carrito está vacío</p>
              <span>Descubre piezas hechas para tu espacio.</span>
              <button className="empty-btn" onClick={() => irA("/productos")}>
                Explorar productos
              </button>
            </div>
          ) : (
            cart.map((item, i) => (
              <div
                key={item.key}
                className="cart-item"
                style={{ animationDelay: isOpen ? `${80 + i * 50}ms` : "0ms" }}
              >
                {item.imagen ? (
                  <img src={item.imagen} alt={item.nombre} className="cart-item-img" />
                ) : (
                  <span className="cart-item-img cart-item-img--empty">
                    <FiShoppingBag />
                  </span>
                )}

                <div className="item-info">
                  <span className="item-name">{item.nombre}</span>
                  {item.color && <span className="item-color">Color: {item.color}</span>}

                  <div className="quantity-control">
                    <button
                      onClick={() => decreaseQuantity(item.key)}
                      disabled={item.cantidad <= 1}
                      aria-label="Disminuir cantidad"
                    >
                      −
                    </button>
                    <span>{item.cantidad}</span>
                    <button onClick={() => increaseQuantity(item.key)} aria-label="Aumentar cantidad">
                      +
                    </button>
                  </div>

                  <span className="item-price">{formatCOP(item.precio * item.cantidad)}</span>
                </div>

                <button
                  className="remove-btn"
                  onClick={() => removeFromCart(item.key)}
                  aria-label={`Quitar ${item.nombre}`}
                  title="Quitar"
                >
                  <FiTrash2 />
                </button>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-footer">
            <div className="cart-total">
              <span>Total</span>
              <strong>{formatCOP(totalPrice)}</strong>
            </div>
            <p className="cart-note">El envío se coordina con un asesor después de tu compra.</p>
            <button className="checkout-btn" onClick={() => irA("/checkout")}>
              Comprar
            </button>
            <button className="continue-btn" onClick={close}>
              Seguir comprando
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

export default CartDrawer;
