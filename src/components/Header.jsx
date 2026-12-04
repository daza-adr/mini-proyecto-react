import { STORE_NAME, WHATSAPP_LINK } from '../constants/store.js';
import brandLogo from '../assets/daza-gamestore-logo.png';

export default function Header({ activeSession, onLogout }) {
  const isAdmin = activeSession?.role === 'Administrador';

  if (isAdmin) {
    return (
      <aside
        className="sidebar admin-sidebar has-session"
        aria-label="Navegación del panel de administración"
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
          <a href="#quienes-somos"><span className="nav-code">03</span><span>Quiénes somos</span></a>
          <a href="#administracion"><span className="nav-code">04</span><span>Administración</span></a>
        </nav>
        <div className="sidebar-session" aria-label="Sesión activa">
          <div className="sidebar-session-info">
            <p>Sesión activa · Administrador</p>
            <strong>{activeSession.name}</strong>
          </div>
          <button type="button" onClick={onLogout}>Cerrar sesión</button>
        </div>
        <a className="sidebar-footer" href={WHATSAPP_LINK} target="_blank" rel="noreferrer">
          WhatsApp ↗
        </a>
      </aside>
    );
  }

  return (
    <header
      className="fixed inset-x-0 top-0 z-30 grid h-[108px] grid-cols-[1fr_auto] grid-rows-[48px_42px] items-center gap-1 border-b border-[var(--border)] bg-[rgb(24_19_34_/94%)] px-3 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,.16)] backdrop-blur-xl md:h-[76px] md:grid-cols-[auto_minmax(0,1fr)_auto] md:grid-rows-1 md:gap-7 md:px-9"
      aria-label="Navegación principal"
    >
      <a className="flex items-center gap-2.5" href="#inicio" aria-label={`${STORE_NAME}, inicio`}>
        <img className="brand-logo brand-logo-navbar" src={brandLogo} alt="" />
        <span className="logo-copy hidden sm:grid">
          <strong>DAZA</strong>
          <span>GAMESTORE</span>
        </span>
      </a>
      <nav className="col-span-2 row-start-2 flex items-stretch justify-between gap-1 md:col-span-1 md:row-start-1 md:justify-center">
        <a className="flex min-h-10 flex-1 items-center justify-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:flex-none md:px-3 md:text-sm" href="#inicio">Inicio</a>
        <a className="flex min-h-10 flex-1 items-center justify-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:flex-none md:px-3 md:text-sm" href="#catalogo">Catálogo PS5</a>
        <a className="flex min-h-10 flex-1 items-center justify-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:flex-none md:px-3 md:text-sm" href="#quienes-somos">Quiénes somos</a>
        <a className="flex min-h-10 flex-1 items-center justify-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:flex-none md:px-3 md:text-sm" href="#como-comprar">Cómo comprar</a>
      </nav>
      <nav className="col-start-2 row-start-1 flex items-center justify-end gap-1.5" aria-label="Cuenta">
        {activeSession ? (
          <>
            <span className="hidden max-w-44 grid-cols-1 text-right md:grid">
              <strong>{activeSession.name}</strong>
              {activeSession.detail && <small className="text-[10px] text-[var(--text-muted)]">{activeSession.detail}</small>}
            </span>
            <button className="flex min-h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2 text-xs font-bold text-[var(--text)] transition hover:border-[var(--accent-hover)] hover:text-[var(--accent-text)] md:px-3 md:text-sm" type="button" onClick={onLogout}>Cerrar sesión</button>
          </>
        ) : (
          <>
            <a className="flex min-h-9 items-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:px-3 md:text-sm" href="#registro">Crear cuenta</a>
            <a className="flex min-h-9 items-center rounded-lg border border-[var(--accent-hover)] bg-[var(--accent)] px-2 text-xs font-bold text-[var(--text)] transition hover:bg-[var(--accent-hover)] md:px-3 md:text-sm" href="#login">Entrar</a>
          </>
        )}
        {activeSession?.role !== 'Administrador' && (
          <a
            className="flex min-h-9 items-center rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] md:px-3 md:text-sm"
            href="#administracion"
            aria-label="Iniciar sesión como administrador"
          >
            Admin
          </a>
        )}
      </nav>
    </header>
  );
}


