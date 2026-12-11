import { useEffect, useState } from 'react';
import { STORE_NAME, WHATSAPP_LINK } from '../constants/store.js';
import brandLogo from '../assets/daza-gamestore-logo.png';

export default function Header({
  activeSession,
  onLogout,
  cartCount = 0,
  permissions,
}) {
  const isAdmin = activeSession?.role === 'Administrador';
  const isEmployee = activeSession?.role === 'Empleado';
  const isStaff = isAdmin || isEmployee;
  const customerLoginEnabled = permissions?.cliente_registro_inicio_sesion !== false;
  const shoppingEnabled = permissions?.cliente_compras !== false;
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const closeMenu = () => setIsMenuOpen(false);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeMenu();
    };
    window.addEventListener('hashchange', closeMenu);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', closeMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (isStaff) {
    return (
      <aside
        className="sidebar admin-sidebar has-session"
        aria-label="Navegación del panel de administración"
      >
        <a className="logo" href="#inicio" aria-label={`${STORE_NAME}, inicio`} onClick={() => setIsMenuOpen(false)}>
          <img className="brand-logo brand-logo-sidebar" src={brandLogo} alt="" />
          <span className="logo-copy">
            <strong>DAZA</strong>
            <span>GAMESTORE</span>
          </span>
        </a>
        <button
          className={`menu-toggle admin-menu-toggle${isMenuOpen ? ' is-open' : ''}`}
          type="button"
          aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
          aria-expanded={isMenuOpen}
          aria-controls="admin-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
        <nav id="admin-navigation" className={isMenuOpen ? 'is-open' : ''}>
          <a href="#inicio" onClick={() => setIsMenuOpen(false)}><span className="nav-code">01</span><span>Inicio</span></a>
          <a href="#catalogo" onClick={() => setIsMenuOpen(false)}><span className="nav-code">02</span><span>Catálogo PS5</span></a>
          <a href="#quienes-somos" onClick={() => setIsMenuOpen(false)}><span className="nav-code">03</span><span>Quiénes somos</span></a>
          <a href="#administracion" onClick={() => setIsMenuOpen(false)}><span className="nav-code">04</span><span>{isAdmin ? 'Administración' : 'Panel de empleado'}</span></a>
        </nav>
        <div className="sidebar-session" aria-label="Sesión activa">
          <div className="sidebar-session-info">
            <p>Sesión activa · {isAdmin ? 'Administrador' : 'Empleado'}</p>
            <strong>{activeSession.name}</strong>
          </div>
          <button type="button" onClick={() => { setIsMenuOpen(false); onLogout(); }}>Cerrar sesión</button>
        </div>
        <a className="sidebar-footer" href={WHATSAPP_LINK} target="_blank" rel="noreferrer">
          WhatsApp ↗
        </a>
      </aside>
    );
  }

  return (
    <header
      className="top-navbar"
      aria-label="Navegación principal"
    >
      <a className="top-navbar-logo" href="#inicio" aria-label={`${STORE_NAME}, inicio`} onClick={() => setIsMenuOpen(false)}>
        <img className="brand-logo brand-logo-navbar" src={brandLogo} alt="" />
        <span className="logo-copy">
          <strong>DAZA</strong>
          <span>GAMESTORE</span>
        </span>
      </a>
      <button
        className={`menu-toggle${isMenuOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
        aria-expanded={isMenuOpen}
        aria-controls="primary-navigation"
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      <div className={`top-navbar-menu${isMenuOpen ? ' is-open' : ''}`}>
        <nav id="primary-navigation" className="top-navbar-links" aria-label="Navegación">
          <a href="#inicio" onClick={() => setIsMenuOpen(false)}>Inicio</a>
          <a href="#catalogo" onClick={() => setIsMenuOpen(false)}>Catálogo PS5</a>
          <a href="#productos" onClick={() => setIsMenuOpen(false)}>Productos</a>
          <a href="#servicios" onClick={() => setIsMenuOpen(false)}>Servicios</a>
          {shoppingEnabled && <a className="cart-nav-link" href="#carrito" onClick={() => setIsMenuOpen(false)}>
            Carrito <span aria-label={`${cartCount} productos`}>{cartCount}</span>
          </a>}
          {activeSession?.role === 'Usuario'
            && permissions?.cliente_historial_pedidos !== false && (
            <a href="#mis-pedidos" onClick={() => setIsMenuOpen(false)}>Mis pedidos</a>
          )}
          <a href="#quienes-somos" onClick={() => setIsMenuOpen(false)}>Quiénes somos</a>
          <a href="#como-comprar" onClick={() => setIsMenuOpen(false)}>Cómo comprar</a>
        </nav>
        <nav className="top-navbar-account" aria-label="Cuenta">
          {activeSession ? (
            <>
              <span className="top-navbar-session">
                <strong>{activeSession.name}</strong>
                {activeSession.detail && <small>{activeSession.detail}</small>}
              </span>
              <button type="button" onClick={() => { setIsMenuOpen(false); onLogout(); }}>Cerrar sesión</button>
            </>
          ) : (
            <>
              {customerLoginEnabled && (
                <a href="#registro" onClick={() => setIsMenuOpen(false)}>Crear cuenta</a>
              )}
              <a className="top-navbar-login" href="#login" onClick={() => setIsMenuOpen(false)}>Entrar</a>
            </>
          )}
          {!isStaff && (
            <a
              href="#administracion"
              aria-label="Iniciar sesión como administrador"
              onClick={() => setIsMenuOpen(false)}
            >
              Admin
            </a>
          )}
          {!isStaff && (
            <a href="#empleado-login" onClick={() => setIsMenuOpen(false)}>Empleado</a>
          )}
        </nav>
      </div>
    </header>
  );
}


