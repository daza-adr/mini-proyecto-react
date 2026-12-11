import { useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) {
    throw new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudo iniciar sesión como empleado.');
  }
  return result;
}

export default function EmployeeLogin({ userSessionActive, onLogin }) {
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${apiUrl}/empleados/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      const result = await readResponse(response);
      if (typeof result.expires_in !== 'number' || result.expires_in <= 0) {
        throw new Error('La respuesta del servidor no incluye una duración de sesión válida.');
      }
      onLogin({
        access_token: result.access_token,
        employee: result.employee,
        expires_at: Date.now() + result.expires_in * 1000,
      });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="login-page" aria-labelledby="employee-login-title">
      <div className="login-card">
        <div className="login-heading">
          <img className="brand-logo brand-logo-account" src={brandLogo} alt="" />
          <div>
            <p>DAZA GAMESTORE // EQUIPO</p>
            <h2 id="employee-login-title">Acceso de empleado</h2>
          </div>
        </div>
        {userSessionActive ? (
          <p role="status">
            Cierra la sesión de cliente antes de ingresar como empleado.
            {' '}<a href="#login">Ir a inicio de sesión</a>
          </p>
        ) : (
          <form className="registration-form" onSubmit={handleLogin}>
            <label className="form-field" htmlFor="employee-email">
              Correo electrónico
              <input
                id="employee-email"
                type="email"
                autoComplete="username"
                value={credentials.email}
                onChange={(event) => setCredentials((current) => ({
                  ...current,
                  email: event.target.value,
                }))}
                required
              />
            </label>
            <label className="form-field" htmlFor="employee-password">
              Contraseña
              <input
                id="employee-password"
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
          <p className={`form-message ${message.type}`} role="alert">
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
