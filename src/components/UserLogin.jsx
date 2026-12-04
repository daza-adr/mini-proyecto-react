import { useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) {
    throw new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudo iniciar sesión.');
  }
  return result;
}

export default function UserLogin({
  userSession,
  adminSessionActive,
  onLogin,
  onLogout,
}) {
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${apiUrl}/usuarios/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      const result = await readResponse(response);
      onLogin({ access_token: result.access_token, user: result.user });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="login-page" id="login" aria-labelledby="user-login-title">
      <div className="login-card">
        <div className="login-heading">
          <img className="brand-logo brand-logo-account" src={brandLogo} alt="" />
          <div>
            <p>DAZA GAMESTORE // CLIENTES</p>
            <h2 id="user-login-title">Iniciar sesión</h2>
          </div>
        </div>
        {adminSessionActive ? (
          <p role="status">
            Hay una sesión de administrador activa. Ciérrala antes de iniciar sesión como usuario.
            {' '}<a href="#administracion">Ir a administración</a>
          </p>
        ) : userSession ? (
          <>
            <p className="form-message success">
              Sesión iniciada como {userSession.user.nombre} ({userSession.user.email}).
            </p>
            <button className="admin-secondary-button" type="button" onClick={onLogout}>
              Cerrar sesión
            </button>
          </>
        ) : (
          <>
            <form className="registration-form" onSubmit={handleLogin}>
              <label className="form-field" htmlFor="user-email">
                Correo electrónico
                <input
                  id="user-email"
                  type="email"
                  autoComplete="email"
                  value={credentials.email}
                  onChange={(event) => setCredentials((current) => ({
                    ...current,
                    email: event.target.value,
                  }))}
                  required
                />
              </label>
              <label className="form-field" htmlFor="user-password">
                Contraseña
                <input
                  id="user-password"
                  type="password"
                  autoComplete="current-password"
                  value={credentials.password}
                  onChange={(event) => setCredentials((current) => ({
                    ...current,
                    password: event.target.value,
                  }))}
                  required
                />
              </label>
              <button className="registration-submit" type="submit" disabled={isLoading}>
                {isLoading ? 'Conectando…' : 'Iniciar sesión'}
              </button>
            </form>
            <button
              className="mt-3 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-bold text-[var(--accent-text)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
              type="button"
              onClick={() => setMessage({
                type: 'success',
                text: 'Recuperación de contraseña: pronto recibirás aquí las instrucciones.',
              })}
            >
              ¿Olvidaste tu contraseña?
            </button>
            <p className="login-register-link">
              ¿Aún no tienes cuenta? <a href="#registro">Regístrate</a>
            </p>
          </>
        )}
        {message && (
          <p className={`form-message ${message.type}`} role="status">
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
