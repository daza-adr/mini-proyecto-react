import { STORE_NAME, WHATSAPP_LINK } from '../constants/store.js';
import brandLogo from '../assets/daza-gamestore-logo.png';

export default function Footer() {
  return (
    <footer className="site-footer" id="contacto">
      <div className="footer-main">
        <div className="footer-brand">
          <a className="footer-brand-link" href="#inicio" aria-label={`${STORE_NAME}, inicio`}>
            <img className="brand-logo brand-logo-footer" src={brandLogo} alt="" />
            <span className="footer-brand-name">
              <strong>{STORE_NAME}</strong>
              <span>CATÁLOGO PS5</span>
            </span>
          </a>
          <p>Descubre juegos para PS5 y consulta cada detalle antes de elegir tu próxima aventura.</p>
          <span className="footer-brand-tag">Información · Catálogo · Atención directa</span>
        </div>

        <nav className="footer-column" aria-label="Explorar la tienda">
          <h2>Explora</h2>
          <a href="#inicio">Inicio</a>
          <a href="#catalogo">Catálogo PS5</a>
          <a href="#como-comprar">Cómo comprar</a>
        </nav>

        <nav className="footer-column" aria-label="Acceso a tu cuenta">
          <h2>Tu cuenta</h2>
          <a href="#registro">Crear cuenta</a>
          <a href="#login">Iniciar sesión</a>
          <a href="#administracion">Administración</a>
        </nav>

        <div className="footer-contact">
          <p className="footer-contact-eyebrow">¿TIENES UN JUEGO EN MENTE?</p>
          <h2>Hablemos por WhatsApp</h2>
          <p>Confirma disponibilidad y precio antes de realizar tu compra.</p>
          <a href={WHATSAPP_LINK} target="_blank" rel="noreferrer">
            Escribir por WhatsApp <span aria-hidden="true">↗</span>
          </a>
          <span className="footer-phone">+57 324 362 8343</span>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} {STORE_NAME}. Todos los derechos reservados.</p>
        <p>Precios e inventario de ejemplo: confirma los detalles por WhatsApp.</p>
        <a href="#inicio">Volver arriba <span aria-hidden="true">↑</span></a>
      </div>
    </footer>
  );
}
