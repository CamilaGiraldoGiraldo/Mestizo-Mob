import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import img1 from "../../assets/portada.jpg";
import img2 from "../../assets/portada2.jpg";
import img3 from "../../assets/portada3.jpg";
import "./Intro.css";

const images = [img1, img2, img3];
const DURACION = 5000;

export default function Intro() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    // Precarga las siguientes portadas para que el cambio sea suave
    images.slice(1).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, DURACION);
    return () => clearInterval(interval);
  }, [current]);

  const entrar = () => {
    setSaliendo(true);
    setTimeout(() => navigate("/landing"), 550);
  };

  return (
    <div className={`intro ${saliendo ? "intro--exit" : ""}`}>
      {images.map((src, i) => (
        <img
          key={i}
          src={src}
          alt=""
          aria-hidden="true"
          className={`intro-bg ${i === current ? "active" : ""}`}
          fetchPriority={i === 0 ? "high" : "low"}
        />
      ))}

      <div className="intro-overlay" />

      <div className="intro-content">
        <p className="intro-eyebrow">Mestizo Mobiliario</p>
        <span className="intro-line" />
        <button onClick={entrar}>Bienvenido</button>
      </div>

      <div className="intro-dots" role="tablist" aria-label="Portadas">
        {images.map((_, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={i === current}
            aria-label={`Portada ${i + 1}`}
            className={`intro-dot ${i === current ? "active" : ""}`}
            onClick={() => setCurrent(i)}
          >
            <span style={{ animationDuration: `${DURACION}ms` }} />
          </button>
        ))}
      </div>
    </div>
  );
}
