import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Videojuegos from './components/Videojuegos.jsx';
import RegistrationForm from './components/RegistrationForm.jsx';
import AdminLogin from './components/AdminLogin.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import UserLogin from './components/UserLogin.jsx';
import { useEffect, useState } from 'react';

const adminTokenStorageKey = 'adminAccessToken';
const adminUsernameStorageKey = 'adminUsername';
const userSessionStorageKey = 'userSession';

export default function App() {
  const [adminToken, setAdminToken] = useState(() => {
    const storedAdminToken = sessionStorage.getItem(adminTokenStorageKey);
    if (storedAdminToken && sessionStorage.getItem(userSessionStorageKey)) {
      sessionStorage.removeItem(adminTokenStorageKey);
      sessionStorage.removeItem(adminUsernameStorageKey);
      sessionStorage.removeItem(userSessionStorageKey);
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

    const storedSession = sessionStorage.getItem(userSessionStorageKey);
    if (!storedSession) return null;

    try {
      const session = JSON.parse(storedSession);
      if (
        typeof session?.access_token !== 'string'
        || typeof session?.user?.nombre !== 'string'
        || typeof session?.user?.email !== 'string'
      ) {
        sessionStorage.removeItem(userSessionStorageKey);
        return null;
      }
      return session;
    } catch {
      sessionStorage.removeItem(userSessionStorageKey);
      return null;
    }
  });
  const [section, setSection] = useState(() => window.location.hash || '#inicio');

  useEffect(() => {
    const handleHashChange = () => setSection(window.location.hash || '#inicio');
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  function handleAdminLogin(accessToken, username) {
    if (userSession) return;
    sessionStorage.setItem(adminTokenStorageKey, accessToken);
    sessionStorage.setItem(adminUsernameStorageKey, username);
    setAdminToken(accessToken);
    setAdminUsername(username);
    window.location.hash = '#inicio';
  }

  function handleAdminLogout() {
    sessionStorage.removeItem(adminTokenStorageKey);
    sessionStorage.removeItem(adminUsernameStorageKey);
    setAdminToken(null);
    setAdminUsername(null);
    window.location.hash = '#inicio';
  }

  function handleUserLogin(session) {
    if (adminToken) return;
    sessionStorage.setItem(userSessionStorageKey, JSON.stringify(session));
    setUserSession(session);
    window.location.hash = '#inicio';
  }

  function handleUserLogout() {
    sessionStorage.removeItem(userSessionStorageKey);
    setUserSession(null);
    window.location.hash = '#inicio';
  }

  const activeSession = adminToken
    ? { role: 'Administrador', name: adminUsername || 'Administrador' }
    : userSession
      ? {
        role: 'Usuario',
        name: userSession.user.nombre,
        detail: userSession.user.email,
      }
      : null;

  return (
    <div className={`app${activeSession ? ' has-session' : ''}`}>
      <Header
        activeSession={activeSession}
        onLogout={adminToken ? handleAdminLogout : handleUserLogout}
      />
      <main id="contenido">
        {section === '#registro' ? (
          <RegistrationForm />
        ) : (section === '#login' || section === '#admin-login') ? (
          <UserLogin
            userSession={userSession}
            adminSessionActive={Boolean(adminToken)}
            onLogin={handleUserLogin}
            onLogout={handleUserLogout}
          />
        ) : section === '#administracion' ? (
          adminToken
            ? <AdminPanel token={adminToken} onLogout={handleAdminLogout} />
            : <AdminLogin
              userSessionActive={Boolean(userSession)}
              onLogin={handleAdminLogin}
            />
        ) : (
          <Videojuegos />
        )}
      </main>
      <Footer />
    </div>
  );
}
