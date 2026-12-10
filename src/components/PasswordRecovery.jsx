import { useEffect, useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

function getResetToken() {
  const query = window.location.hash.split('?')[1] || '';
  return new URLSearchParams(query).get('token');
}

export default function PasswordRecovery() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [resetToken, setResetToken] = useState(getResetToken);
  const [resetComplete, setResetComplete] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      setResetToken(getResetToken());
      setResetComplete(false);
      setMessage(null);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);
  const passwordRequirements = [
    { label: 'Al menos 8 caracteres', met: Array.from(password).length >= 8 },
    { label: 'Una mayúscula (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'Una minúscula (a-z)', met: /[a-z]/.test(password) },
    { label: 'Un número (0-9)', met: /[0-9]/.test(password) },
    {
      label: 'Máximo 72 bytes',
      met: password.length > 0 && new TextEncoder().encode(password).length <= 72,
    },
  ];

  async function handleSubmit(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const isReset = Boolean(resetToken);
      if (isReset && password !== confirmPassword) {
        throw new Error('Las contraseñas no coinciden.');
      }
      if (isReset && passwordRequirements.some((requirement) => !requirement.met)) {
        throw new Error('Completa todos los requisitos indicados para la contraseña.');
      }

      const response = await fetch(`${apiUrl}/usuarios/${isReset
        ? 'restablecer-contrasena'
        : 'solicitar-recuperacion'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isReset
          ? { token: resetToken, password }
          : { email }),
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta no válida. Inténtalo más tarde.');
      }
      if (!response.ok) {
        const detail = Array.isArray(result.detail)
          ? result.detail.map((issue) => issue.msg).filter(Boolean).join(' ')
          : result.detail;
        throw new Error(typeof detail === 'string' && detail
          ? detail
          : 'No se pudo completar la solicitud. Inténtalo de nuevo.');
      }

      if (isReset) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#recuperar-contrasena`,
        );
        setResetToken(null);
        setResetComplete(true);
        setPassword('');
        setConfirmPassword('');
        setMessage({
          type: 'success',
          text: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.',
        });
      } else {
        setMessage({
          type: 'success',
          text: result.message,
        });
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof TypeError
          ? 'No se pudo conectar con el servidor. Inténtalo nuevamente.'
          : error.message,
      });
    } finally {
      setIsLoading(false);
    }
  }

  const isReset = Boolean(resetToken);

  return (
    <section className="login-page" aria-labelledby="password-recovery-title">
      <div className="login-card">
        <div className="login-heading">
          <img className="brand-logo brand-logo-account" src={brandLogo} alt="" />
          <div>
            <p>DAZA GAMESTORE // CLIENTES</p>
            <h2 id="password-recovery-title">
              {resetComplete
                ? 'Contraseña actualizada'
                : isReset
                  ? 'Crear contraseña nueva'
                  : 'Recuperar contraseña'}
            </h2>
          </div>
        </div>
        <p>
          {resetComplete
            ? 'Ya puedes iniciar sesión con tu nueva contraseña.'
            : isReset
              ? 'Elige una contraseña segura para volver a acceder a tu cuenta.'
              : 'Escribe el correo electrónico asociado a la cuenta cuya contraseña quieres cambiar.'}
        </p>
        {!resetComplete && (message?.type !== 'success' || !isReset) ? (
          <form className="registration-form" onSubmit={handleSubmit}>
            {isReset ? (
              <>
                <label className="form-field" htmlFor="recovery-password">
                  Nueva contraseña
                  <input
                    id="recovery-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setMessage(null);
                    }}
                    required
                  />
                </label>
                <ul className="password-requirements" aria-label="Requisitos de contraseña">
                  {passwordRequirements.map((requirement) => (
                    <li key={requirement.label} className={requirement.met ? 'requirement-met' : ''}>
                      {requirement.met ? '✓' : '○'} {requirement.label}
                    </li>
                  ))}
                </ul>
                <label className="form-field" htmlFor="recovery-password-confirm">
                  Confirmar contraseña
                  <input
                    id="recovery-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      setMessage(null);
                    }}
                    required
                  />
                </label>
              </>
            ) : (
              <label className="form-field" htmlFor="recovery-email">
                Correo electrónico
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setMessage(null);
                  }}
                  required
                />
              </label>
            )}
            <button className="registration-submit" type="submit" disabled={isLoading}>
              {isLoading
                ? 'Procesando…'
                : isReset
                  ? 'Actualizar contraseña'
                  : 'Solicitar instrucciones'}
            </button>
          </form>
        ) : null}
        {message && (
          <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
        <a
          className="login-recovery-button flex items-center justify-center"
          href="#login"
        >
          Volver a iniciar sesión
        </a>
      </div>
    </section>
  );
}
