import "./CartToast.css";

export default function CartToast({ visible, productName, imagen, onClick }) {
  return (
    <div
      className={`cart-toast ${visible ? "show" : ""}`}
      role="status"
      aria-live="polite"
      onClick={onClick}
    >
      <div className="toast-content">
        {imagen ? (
          <span className="toast-thumb">
            <img src={imagen} alt="" />
            <span className="toast-check toast-check--mini">✓</span>
          </span>
        ) : (
          <span className="toast-check">✓</span>
        )}
        <div className="toast-texts">
          <p className="toast-title">Añadido al carrito</p>
          <p className="toast-product">{productName}</p>
          <span className="toast-link">Ver carrito →</span>
        </div>
      </div>
      {visible && <span className="toast-progress" />}
    </div>
  );
}
