import { useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

export default function PasswordRecovery() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    setMessage({
      type: 'error',
      text: 'No se envió ningún correo. La recuperación se activará cuando configuremos el proveedor de email.',
    });
  }

  return (
    <section className="login-page" aria-labelledby="password-recovery-title">
      <div className="login-card">
        <div className="login-heading">
          <img className="brand-logo brand-logo-account" src={brandLogo} alt="" />
          <div>
            <p>DAZA GAMESTORE // CLIENTES</p>
            <h2 id="password-recovery-title">Recuperar contraseña</h2>
          </div>
        </div>
        <p>Escribe el correo electrónico asociado a la cuenta cuya contraseña quieres cambiar.</p>
        <form className="registration-form" onSubmit={handleSubmit}>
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
          <button className="registration-submit" type="submit">
            Solicitar instrucciones
          </button>
        </form>
        {message && (
          <p className={`form-message ${message.type}`} role="status">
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
