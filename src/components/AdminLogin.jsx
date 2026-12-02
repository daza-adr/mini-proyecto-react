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

export default function AdminLogin({ userSessionActive, onLogin }) {
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${apiUrl}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      const result = await readResponse(response);
      onLogin(result.access_token, credentials.username);
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="login-page" aria-labelledby="admin-login-title">
      <div className="login-card">
        <div className="login-heading">
          <img className="brand-logo brand-logo-account" src={brandLogo} alt="" />
          <div>
            <p>DAZA GAMESTORE // ADMIN</p>
            <h2 id="admin-login-title">Acceso de administrador</h2>
          </div>
        </div>
        {userSessionActive ? (
          <p role="status">
            Hay una sesión de usuario activa. Ciérrala antes de ingresar como administrador.
            {' '}<a href="#login">Ir al inicio de sesión</a>
          </p>
        ) : (
          <form className="registration-form" onSubmit={handleLogin}>
            <label className="form-field" htmlFor="admin-username">
              Usuario administrador
              <input
                id="admin-username"
                autoComplete="username"
                value={credentials.username}
                onChange={(event) => setCredentials((current) => ({
                  ...current,
                  username: event.target.value,
                }))}
                required
              />
            </label>
            <label className="form-field" htmlFor="admin-password">
              Contraseña
              <input
                id="admin-password"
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
              {isLoading ? 'Ingresando…' : 'Iniciar sesión'}
            </button>
          </form>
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
