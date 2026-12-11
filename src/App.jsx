import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Videojuegos from './components/Videojuegos.jsx';
import RegistrationForm from './components/RegistrationForm.jsx';
import AdminLogin from './components/AdminLogin.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import EmployeeLogin from './components/EmployeeLogin.jsx';
import UserLogin from './components/UserLogin.jsx';
import QuienesSomos from './components/QuienesSomos.jsx';
import PasswordRecovery from './components/PasswordRecovery.jsx';
import Products from './components/Products.jsx';
import ProductDetail from './components/ProductDetail.jsx';
import Services from './components/Services.jsx';
import Cart from './components/Cart.jsx';
import Checkout from './components/Checkout.jsx';
import PaymentResult from './components/PaymentResult.jsx';
import MyOrders from './components/MyOrders.jsx';
import ChatBot from './components/ChatBot.jsx';
import { WHATSAPP_LINK } from './constants/store.js';
import { DEMO_STOCK, slugifyProductName } from './constants/products.js';
import { useCallback, useEffect, useState } from 'react';

const adminTokenStorageKey = 'adminAccessToken';
const adminUsernameStorageKey = 'adminUsername';
const userSessionStorageKey = 'userSession';
const employeeSessionStorageKey = 'employeeSession';
const cartStorageKey = 'dazaStoreCart';
const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const defaultPermissions = {
  empleado_dashboard: true,
  empleado_pedidos: true,
  empleado_catalogo: true,
  empleado_clientes: true,
  empleado_servicios: true,
  cliente_registro_inicio_sesion: true,
  cliente_compras: true,
  cliente_historial_pedidos: true,
  cliente_chatbot: true,
};

function getSectionFromHash() {
  if (new URLSearchParams(window.location.search).has('id')) return '#pago-resultado';
  const hash = window.location.hash || '#inicio';
  return hash.split('?')[0];
}

export default function App() {
  const [adminToken, setAdminToken] = useState(() => {
    const storedAdminToken = sessionStorage.getItem(adminTokenStorageKey);
    if (
      storedAdminToken
      && (
        sessionStorage.getItem(userSessionStorageKey)
        || localStorage.getItem(userSessionStorageKey)
        || sessionStorage.getItem(employeeSessionStorageKey)
      )
    ) {
      sessionStorage.removeItem(adminTokenStorageKey);
      sessionStorage.removeItem(adminUsernameStorageKey);
      sessionStorage.removeItem(userSessionStorageKey);
      localStorage.removeItem(userSessionStorageKey);
      sessionStorage.removeItem(employeeSessionStorageKey);
      return null;
    }
    if (!storedAdminToken) sessionStorage.removeItem(adminUsernameStorageKey);
    return storedAdminToken;
  });
  const [adminUsername, setAdminUsername] = useState(() => (
    sessionStorage.getItem(adminTokenStorageKey)
      ? sessionStorage.getItem(adminUsernameStorageKey)
      : null
  ));
  const [userSession, setUserSession] = useState(() => {
    if (sessionStorage.getItem(adminTokenStorageKey)) return null;

    const storedSession = sessionStorage.getItem(userSessionStorageKey)
      || localStorage.getItem(userSessionStorageKey);
    if (!storedSession) return null;

    try {
      const session = JSON.parse(storedSession);
      if (
        typeof session?.access_token !== 'string'
        || typeof session?.user?.nombre !== 'string'
        || typeof session?.user?.email !== 'string'
        || (
          'expires_at' in session
          && (
            typeof session.expires_at !== 'number'
            || !Number.isFinite(session.expires_at)
            || session.expires_at <= Date.now()
          )
        )
      ) {
        sessionStorage.removeItem(userSessionStorageKey);
        localStorage.removeItem(userSessionStorageKey);
        return null;
      }
      return session;
    } catch {
      sessionStorage.removeItem(userSessionStorageKey);
      localStorage.removeItem(userSessionStorageKey);
      return null;
    }
  });
  const [employeeSession, setEmployeeSession] = useState(() => {
    if (sessionStorage.getItem(adminTokenStorageKey)) return null;
    const storedSession = sessionStorage.getItem(employeeSessionStorageKey);
    if (!storedSession) return null;
    try {
      const session = JSON.parse(storedSession);
      if (
        typeof session?.access_token !== 'string'
        || typeof session?.employee?.nombre !== 'string'
        || typeof session?.employee?.email !== 'string'
        || !Number.isFinite(session?.expires_at)
        || session.expires_at <= Date.now()
      ) {
        sessionStorage.removeItem(employeeSessionStorageKey);
        return null;
      }
      return session;
    } catch {
      sessionStorage.removeItem(employeeSessionStorageKey);
      return null;
    }
  });
  const [permissions, setPermissions] = useState(null);
  const [accountPermissions, setAccountPermissions] = useState(null);
  const [permissionsError, setPermissionsError] = useState('');
  const [section, setSection] = useState(getSectionFromHash);
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = JSON.parse(localStorage.getItem(cartStorageKey) || '[]');
      if (!Array.isArray(savedCart)) return [];
      return savedCart.filter((item) => (
        typeof item?.cartKey === 'string'
        && typeof item?.name === 'string'
        && typeof item?.image === 'string'
        && Number.isFinite(item?.price)
        && item.price > 0
        && Number.isInteger(item?.quantity)
        && item.quantity >= 1
        && item.quantity <= DEMO_STOCK
      ));
    } catch {
      localStorage.removeItem(cartStorageKey);
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    let isCurrent = true;
    fetch(`${apiUrl}/configuracion`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(typeof result?.detail === 'string'
            ? result.detail
            : 'No se pudieron consultar las funciones disponibles.');
        }
        return result;
      })
      .then((result) => {
        if (!isCurrent) return;
        setPermissions(result);
        setPermissionsError('');
      })
      .catch((error) => {
        if (!isCurrent) return;
        setPermissionsError(error.message);
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  function addToCart(product, requestedQuantity = 1) {
    const cartKey = String(product.id || slugifyProductName(product.name));
    const quantity = Math.min(Math.max(1, requestedQuantity), DEMO_STOCK);
    setCart((currentCart) => {
      const existing = currentCart.find((item) => item.cartKey === cartKey);
      if (existing) {
        return currentCart.map((item) => (
          item.cartKey === cartKey
            ? { ...item, quantity: Math.min(DEMO_STOCK, item.quantity + quantity) }
            : item
        ));
      }
      return [...currentCart, {
        cartKey,
        productId: Number.isInteger(product.id) ? product.id : null,
        name: product.name,
        image: product.image,
        price: product.storePrice,
        quantity,
      }];
    });
  }

  function updateCartQuantity(cartKey, quantity) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > DEMO_STOCK) return;
    setCart((currentCart) => currentCart.map((item) => (
      item.cartKey === cartKey ? { ...item, quantity } : item
    )));
  }

  function removeCartItem(cartKey) {
    setCart((currentCart) => currentCart.filter((item) => item.cartKey !== cartKey));
  }

  useEffect(() => {
    const handleHashChange = () => setSection(getSectionFromHash());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (section === '#quienes-somos') window.scrollTo(0, 0);
  }, [section]);

  useEffect(() => {
    const expiresAt = userSession?.expires_at;
    if (!Number.isFinite(expiresAt)) return undefined;

    const expireSession = () => {
      sessionStorage.removeItem(userSessionStorageKey);
      localStorage.removeItem(userSessionStorageKey);
      setUserSession(null);
    };
    const remainingTime = expiresAt - Date.now();
    if (remainingTime <= 0) {
      expireSession();
      return undefined;
    }

    const timeoutId = window.setTimeout(expireSession, remainingTime);
    return () => window.clearTimeout(timeoutId);
  }, [userSession?.expires_at]);

  useEffect(() => {
    const expiresAt = employeeSession?.expires_at;
    if (!Number.isFinite(expiresAt)) return undefined;
    const expireSession = () => {
      sessionStorage.removeItem(employeeSessionStorageKey);
      setEmployeeSession(null);
    };
    const remainingTime = expiresAt - Date.now();
    if (remainingTime <= 0) {
      expireSession();
      return undefined;
    }
    const timeoutId = window.setTimeout(expireSession, remainingTime);
    return () => window.clearTimeout(timeoutId);
  }, [employeeSession?.expires_at]);

  function handleAdminLogin(accessToken, username) {
    if (userSession || employeeSession) return;
    sessionStorage.setItem(adminTokenStorageKey, accessToken);
    sessionStorage.setItem(adminUsernameStorageKey, username);
    setAdminToken(accessToken);
    setAdminUsername(username);
    window.location.hash = '#inicio';
  }

  const handleAdminLogout = useCallback(() => {
    sessionStorage.removeItem(adminTokenStorageKey);
    sessionStorage.removeItem(adminUsernameStorageKey);
    setAdminToken(null);
    setAdminUsername(null);
    window.location.hash = '#inicio';
  }, []);

  function handleEmployeeLogin(session) {
    if (userSession || adminToken) return;
    sessionStorage.setItem(employeeSessionStorageKey, JSON.stringify(session));
    setEmployeeSession(session);
    window.location.hash = '#administracion';
  }

  const handleEmployeeLogout = useCallback(() => {
    sessionStorage.removeItem(employeeSessionStorageKey);
    setEmployeeSession(null);
    window.location.hash = '#inicio';
  }, []);

  function handleUserLogin(session, rememberSession) {
    if (adminToken || employeeSession) return;
    const storage = rememberSession ? localStorage : sessionStorage;
    const otherStorage = rememberSession ? sessionStorage : localStorage;
    storage.setItem(userSessionStorageKey, JSON.stringify(session));
    otherStorage.removeItem(userSessionStorageKey);
    setUserSession(session);
    const returnTo = new URLSearchParams(window.location.hash.split('?')[1] || '')
      .get('return');
    window.location.hash = returnTo === 'checkout' ? '#checkout' : '#inicio';
  }

  const handleUserLogout = useCallback(() => {
    sessionStorage.removeItem(userSessionStorageKey);
    localStorage.removeItem(userSessionStorageKey);
    setUserSession(null);
    setAccountPermissions(null);
    window.location.hash = '#inicio';
  }, []);

  useEffect(() => {
    let isCurrent = true;
    const accountSession = userSession || employeeSession;
    const accountPath = userSession
      ? '/usuarios/me/permisos'
      : employeeSession
        ? '/empleados/me/permisos'
        : '';

    if (!accountSession || !accountPath) {
      setAccountPermissions(null);
      return () => {
        isCurrent = false;
      };
    }

    fetch(`${apiUrl}${accountPath}`, {
      headers: { Authorization: `Bearer ${accountSession.access_token}` },
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(typeof result.detail === 'string'
            ? result.detail
            : 'No se pudieron cargar los permisos de esta cuenta.');
        }
        return result;
      })
      .then((result) => {
        if (isCurrent) setAccountPermissions(result);
      })
      .catch((error) => {
        if (!isCurrent) return;
        setAccountPermissions(null);
        setPermissionsError(error.message);
        if (error.message.includes('sesión')) {
          if (userSession) handleUserLogout();
          else handleEmployeeLogout();
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [
    userSession?.access_token,
    employeeSession?.access_token,
    handleUserLogout,
    handleEmployeeLogout,
  ]);

  const activeSession = adminToken
    ? { role: 'Administrador', name: adminUsername || 'Administrador' }
    : employeeSession
      ? {
        role: 'Empleado',
        name: employeeSession.employee.nombre,
        detail: employeeSession.employee.email,
      }
      : userSession
      ? {
        role: 'Usuario',
        name: [userSession.user.nombre, userSession.user.apellido].filter(Boolean).join(' '),
        detail: userSession.user.email,
      }
      : null;
  const staffToken = adminToken || employeeSession?.access_token;
  const effectivePermissions = {
    ...(permissions || defaultPermissions),
    ...(accountPermissions || {}),
  };
  const customerLoginEnabled = effectivePermissions.cliente_registro_inicio_sesion !== false;
  const shoppingEnabled = effectivePermissions.cliente_compras !== false;
  const orderHistoryEnabled = effectivePermissions.cliente_historial_pedidos !== false;
  const chatbotEnabled = effectivePermissions.cliente_chatbot !== false;
  const productRouteKey = section.startsWith('#producto/') ? section.slice('#producto/'.length) : '';
  const isShopPage = ['#productos', '#servicios', '#carrito', '#checkout', '#pago-resultado', '#mis-pedidos'].includes(section)
    || Boolean(productRouteKey);
  const viewportLocked = !(
    ['#inicio', '#catalogo', '#como-comprar', '#quienes-somos'].includes(section)
    || isShopPage
  );
  const hashQuery = window.location.hash.split('?')[1] || window.location.search.slice(1);
  const orderReference = new URLSearchParams(hashQuery).get('id') || '';

  return (
    <div className={`app${staffToken ? ' admin-mode' : ''}${activeSession ? ' has-session' : ''}${section === '#registro' ? ' registration-mode' : ''}${viewportLocked ? ' viewport-locked' : ''}`}>
      <Header
        activeSession={activeSession}
        onLogout={adminToken
          ? handleAdminLogout
          : employeeSession
            ? handleEmployeeLogout
            : handleUserLogout}
        cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        permissions={effectivePermissions}
      />
      <main id="contenido">
        {permissionsError && (
          <p className="form-message error" role="alert">
            No se pudieron verificar los permisos: {permissionsError}
          </p>
        )}
        {section === '#registro' && !customerLoginEnabled ? (
          <p className="form-message" role="status">El registro de clientes está desactivado por el administrador.</p>
        ) : section === '#registro' ? (
          <RegistrationForm />
        ) : section === '#empleado-login' ? (
          staffToken
            ? <AdminPanel
              token={staffToken}
              onLogout={adminToken ? handleAdminLogout : handleEmployeeLogout}
              isAdmin={Boolean(adminToken)}
              permissions={effectivePermissions}
              onPermissionsUpdated={setPermissions}
            />
            : <EmployeeLogin
              userSessionActive={Boolean(userSession)}
              onLogin={handleEmployeeLogin}
            />
        ) : section === '#recuperar-contrasena' ? (
          <PasswordRecovery />
        ) : section === '#login' || section === '#admin-login' ? (
          <UserLogin
            userSession={userSession}
            adminSessionActive={Boolean(staffToken)}
            onLogin={handleUserLogin}
            onLogout={handleUserLogout}
          />
        ) : section === '#administracion' ? (
          staffToken
            ? <AdminPanel
              token={staffToken}
              onLogout={adminToken ? handleAdminLogout : handleEmployeeLogout}
              isAdmin={Boolean(adminToken)}
              permissions={effectivePermissions}
              onPermissionsUpdated={setPermissions}
            />
            : <AdminLogin
              userSessionActive={Boolean(userSession || employeeSession)}
              onLogin={handleAdminLogin}
            />
        ) : section === '#quienes-somos' ? (
          <QuienesSomos />
        ) : section === '#productos' ? (
          <Products
            onAddToCart={shoppingEnabled ? addToCart : undefined}
            shoppingEnabled={shoppingEnabled}
          />
        ) : section === '#servicios' ? (
          <Services />
        ) : section === '#carrito' ? (
          shoppingEnabled
            ? <Cart
              items={cart}
              onUpdateQuantity={updateCartQuantity}
              onRemoveItem={removeCartItem}
              onClearCart={() => setCart([])}
            />
            : <p className="form-message" role="status">Las compras están desactivadas por el administrador.</p>
        ) : section === '#checkout' ? (
          shoppingEnabled
            ? <Checkout items={cart} userSession={userSession} />
            : <p className="form-message" role="status">Las compras están desactivadas por el administrador.</p>
        ) : section === '#mis-pedidos' ? (
          orderHistoryEnabled
            ? <MyOrders userSession={userSession} onLogout={handleUserLogout} />
            : <p className="form-message" role="status">El historial de pedidos está desactivado por el administrador.</p>
        ) : section === '#pago-resultado' ? (
          shoppingEnabled
            ? <PaymentResult orderReference={orderReference} onPaymentApproved={() => setCart([])} />
            : <p className="form-message" role="status">Las compras están desactivadas por el administrador.</p>
        ) : productRouteKey ? (
          <ProductDetail
            productKey={productRouteKey}
            onAddToCart={addToCart}
            shoppingEnabled={shoppingEnabled}
          />
        ) : (
          <Videojuegos shoppingEnabled={shoppingEnabled} />
        )}
      </main>
      <Footer />
      <a
        className={`fixed z-[50] right-4 bottom-4 grid size-[58px] place-items-center rounded-full border-2 border-white/25 bg-[#25d366] fill-[#07140b] shadow-[0_10px_28px_rgba(37,211,102,.32),0_6px_18px_rgba(0,0,0,.28)] transition duration-160 hover:-translate-y-1 hover:scale-[1.03] hover:bg-[#45e37e] md:right-6 md:bottom-6${viewportLocked ? ' viewport-locked-whatsapp' : ''}`}
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noreferrer"
        aria-label="Contactar a DAZA GameStore por WhatsApp"
        title="WhatsApp"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16.04 3A12.9 12.9 0 0 0 5.1 22.24L3.12 29l6.93-1.82A12.96 12.96 0 1 0 16.04 3Zm7.58 18.32c-.32.9-1.86 1.72-2.58 1.82-.66.1-1.49.14-2.41-.16-.56-.17-1.28-.42-2.2-.82-3.87-1.67-6.39-5.55-6.58-5.8-.19-.26-1.57-2.08-1.57-3.97 0-1.89 1-2.82 1.35-3.2.35-.39.77-.48 1.03-.48h.74c.24 0 .55-.09.86.66.32.77 1.09 2.66 1.18 2.86.1.19.16.42.03.68-.13.26-.19.42-.38.65-.19.23-.4.51-.57.68-.19.19-.39.4-.17.78.22.39.97 1.6 2.08 2.59 1.43 1.27 2.63 1.67 3.01 1.86.38.19.61.16.84-.1.22-.26.97-1.13 1.22-1.52.26-.38.51-.32.87-.19.35.13 2.24 1.06 2.63 1.25.38.19.64.29.74.45.09.16.09.93-.23 1.83Z"/>
        </svg>
      </a>
      {chatbotEnabled && <ChatBot userSession={userSession} onLogout={handleUserLogout} />}
    </div>
  );
}
