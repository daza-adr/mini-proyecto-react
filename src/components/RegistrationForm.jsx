import { useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

const initialValues = {
  nombre: '',
  email: '',
  password: '',
  confirmPassword: '',
};

function getPasswordRequirements(password) {
  const characterCount = Array.from(password).length;
  const byteCount = new TextEncoder().encode(password).length;

  return [
    { label: 'Al menos 8 caracteres', met: characterCount >= 8 },
    { label: 'Una letra mayúscula (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'Una letra minúscula (a-z)', met: /[a-z]/.test(password) },
    { label: 'Un número (0-9)', met: /[0-9]/.test(password) },
    { label: 'Máximo 72 bytes', met: password.length > 0 && byteCount <= 72 },
  ];
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validate(values) {
  const errors = {};
  const nombreLength = Array.from(values.nombre.trim()).length;

  if (nombreLength < 2 || nombreLength > 80) {
    errors.nombre = 'Escribe un nombre de entre 2 y 80 caracteres.';
  }

  if (!isValidEmail(values.email)) {
    errors.email = 'Escribe un correo electrónico válido.';
  }

  if (getPasswordRequirements(values.password).some((requirement) => !requirement.met)) {
    errors.password = 'Completa todos los requisitos indicados para la contraseña.';
  }

  if (values.confirmPassword !== values.password || !values.confirmPassword) {
    errors.confirmPassword = 'Las contraseñas deben coincidir.';
  }

  return errors;
}

export default function RegistrationForm() {
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const errors = validate(values);
  const nombreLength = Array.from(values.nombre.trim()).length;

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setTouched((current) => ({ ...current, [name]: true }));
    setMessage(null);
  }

  function handleBlur(event) {
    setTouched((current) => ({ ...current, [event.target.name]: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({
      nombre: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${apiUrl}/usuarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: values.nombre.trim(),
          email: values.email.trim(),
          password: values.password,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        const detail = typeof result.detail === 'string'
          ? result.detail
          : 'Revisa los datos e inténtalo de nuevo.';
        throw new Error(detail);
      }

      setValues(initialValues);
      setTouched({});
      setMessage({
        type: 'success',
        text: `Cuenta creada para ${result.email}.`,
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof TypeError
          ? 'No se pudo conectar con el servidor. Comprueba que FastAPI esté en ejecución.'
          : error.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const fields = [
    {
      name: 'nombre',
      label: 'Nombre',
      type: 'text',
      autoComplete: 'name',
      requirements: [
        { label: 'Entre 2 y 80 caracteres', met: nombreLength >= 2 && nombreLength <= 80 },
      ],
    },
    {
      name: 'email',
      label: 'Correo electrónico',
      type: 'email',
      autoComplete: 'email',
      requirements: [
        { label: 'Formato válido, por ejemplo nombre@dominio.com', met: isValidEmail(values.email) },
      ],
    },
    {
      name: 'password',
      label: 'Contraseña',
      type: 'password',
      autoComplete: 'new-password',
      requirements: getPasswordRequirements(values.password),
    },
    {
      name: 'confirmPassword',
      label: 'Confirmar contraseña',
      type: 'password',
      autoComplete: 'new-password',
      requirements: [
        {
          label: 'Debe coincidir con la contraseña',
          met: Boolean(values.confirmPassword) && values.confirmPassword === values.password,
        },
      ],
    },
  ];

  return (
    <section className="registration" id="registro" aria-labelledby="registration-title">
      <div className="registration-heading">
        <img className="brand-logo brand-logo-registration" src={brandLogo} alt="" />
        <div>
          <p className="section-eyebrow">DAZA GAMESTORE // CLIENTES</p>
          <h2 id="registration-title">Crear cuenta</h2>
        </div>
      </div>
      <p className="registration-intro">
        Crea tu cuenta para iniciar sesión. Tu contraseña se protegerá antes de guardarse.
      </p>
      <form className="registration-form" onSubmit={handleSubmit} noValidate>
        {fields.map((field) => {
          const error = touched[field.name] ? errors[field.name] : null;
          const errorId = `${field.name}-error`;
          const requirementsId = `${field.name}-requirements`;
          const showMissingRequirements = Boolean(touched[field.name]);

          return (
            <div className="form-field" key={field.name}>
              <label htmlFor={field.name}>{field.label}</label>
              <input
                id={field.name}
                name={field.name}
                type={field.type}
                autoComplete={field.autoComplete}
                value={values[field.name]}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={Boolean(error)}
                aria-describedby={`${requirementsId}${error ? ` ${errorId}` : ''}`}
                required
              />
              <ul className="field-requirements" id={requirementsId}>
                {field.requirements.map((requirement) => (
                  <li
                    className={`field-requirement${requirement.met ? ' is-met' : showMissingRequirements ? ' is-missing' : ''}`}
                    key={requirement.label}
                  >
                    <span className="requirement-indicator" aria-hidden="true">
                      {requirement.met ? '✓' : showMissingRequirements ? '!' : '·'}
                    </span>
                    {requirement.label}
                  </li>
                ))}
              </ul>
              {error && <span className="field-error" id={errorId}>{error}</span>}
            </div>
          );
        })}
        <button className="registration-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
        {message && (
          <p className={`form-message ${message.type}`} role="status">
            {message.text}{message.type === 'success' && <> <a href="#login">Iniciar sesión</a></>}
          </p>
        )}
      </form>
    </section>
  );
}
