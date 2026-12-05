import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const CartContext = createContext();
const STORAGE_KEY = "mestizo_cart";

// La clave de un ítem incluye el color: la misma silla en dos colores son dos líneas
const itemKey = (item) => `${item.id}::${item.color || ""}`;

const leerCarrito = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data.map((i) => ({ ...i, key: i.key || itemKey(i) })) : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  // El carrito sobrevive a recargas y al regreso desde la pasarela de pago
  const [cart, setCart] = useState(leerCarrito);
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState({ visible: false, productName: "", imagen: null, id: 0 });
  const toastTimer = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addToCart = useCallback((product) => {
    const nuevo = { ...product, cantidad: Math.max(1, product.cantidad || 1) };
    nuevo.key = itemKey(nuevo);

    setCart((prev) => {
      const existe = prev.find((item) => item.key === nuevo.key);
      if (existe) {
        return prev.map((item) =>
          item.key === nuevo.key ? { ...item, cantidad: item.cantidad + nuevo.cantidad } : item
        );
      }
      return [...prev, nuevo];
    });

    clearTimeout(toastTimer.current);
    setToast({ visible: true, productName: product.nombre, imagen: product.imagen || null, id: Date.now() });
    toastTimer.current = setTimeout(
      () => setToast((t) => ({ ...t, visible: false })),
      2800
    );
  }, []);

  const removeFromCart = useCallback(
    (key) => setCart((prev) => prev.filter((item) => item.key !== key && item.id !== key)),
    []
  );

  const increaseQuantity = useCallback(
    (key) =>
      setCart((prev) =>
        prev.map((item) => (item.key === key ? { ...item, cantidad: item.cantidad + 1 } : item))
      ),
    []
  );

  const decreaseQuantity = useCallback(
    (key) =>
      setCart((prev) =>
        prev.map((item) =>
          item.key === key && item.cantidad > 1 ? { ...item, cantidad: item.cantidad - 1 } : item
        )
      ),
    []
  );

  const clearCart = useCallback(() => setCart([]), []);

  const totalPrice = useMemo(
    () => cart.reduce((total, item) => total + Number(item.precio) * item.cantidad, 0),
    [cart]
  );
  const totalItems = useMemo(() => cart.reduce((acc, item) => acc + item.cantidad, 0), [cart]);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
        clearCart,
        totalPrice,
        totalItems,
        isOpen,
        openCart,
        closeCart,
        toast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
