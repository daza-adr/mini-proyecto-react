import { STORE_NAME, WHATSAPP_LINK } from '../constants/store.js';
import brandLogo from '../assets/daza-gamestore-logo.png';

export default function Header({ activeSession, onLogout }) {
  return (
    <aside
      className={`sidebar${activeSession ? ' has-session' : ''}`}
      aria-label="Navegación principal"
    >
      <a className="logo" href="#inicio" aria-label={`${STORE_NAME}, inicio`}>
        <img className="brand-logo brand-logo-sidebar" src={brandLogo} alt="" />
        <span className="logo-copy">
          <strong>DAZA</strong>
          <span>GAMESTORE</span>
        </span>
      </a>
      <nav>
        <a href="#inicio"><span className="nav-code">01</span><span>Inicio</span></a>
        <a href="#catalogo"><span className="nav-code">02</span><span>Catálogo PS5</span></a>
        <a href="#como-comprar"><span className="nav-code">03</span><span>Cómo comprar</span></a>
        <a href="#registro"><span className="nav-code">04</span><span>Crear cuenta</span></a>
        <a href="#login"><span className="nav-code">05</span><span>Entrar</span></a>
        <a href="#administracion"><span className="nav-code">06</span><span>Admin</span></a>
      </nav>
      {activeSession && (
        <div className="sidebar-session" aria-label="Sesión activa">
          <div className="sidebar-session-info">
            <p>Sesión activa · {activeSession.role}</p>
            <strong>{activeSession.name}</strong>
            {activeSession.detail && <span>{activeSession.detail}</span>}
          </div>
          <button type="button" onClick={onLogout}>Cerrar sesión</button>
        </div>
      )}
      <a className="sidebar-footer" href={WHATSAPP_LINK} target="_blank" rel="noreferrer">
        WhatsApp ↗
      </a>
    </aside>
  );
}


