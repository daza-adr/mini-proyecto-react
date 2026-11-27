import { useState } from 'react';

const initialValues = {
  nombre: '',
  email: '',
  password: '',
  confirmPassword: '',
};

function validate(values) {
  const errors = {};
  const nombre = values.nombre.trim();

  if (nombre.length < 2 || nombre.length > 80) {
    errors.nombre = 'Escribe un nombre de entre 2 y 80 caracteres.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Escribe un correo electrónico válido.';
  }

  if (values.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = 'La contraseña no puede superar 72 bytes.';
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

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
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
      setMessage({ type: 'success', text: `Cuenta creada para ${result.email}.` });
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
    { name: 'nombre', label: 'Nombre', type: 'text', autoComplete: 'name' },
    { name: 'email', label: 'Correo electrónico', type: 'email', autoComplete: 'email' },
    { name: 'password', label: 'Contraseña', type: 'password', autoComplete: 'new-password' },
    { name: 'confirmPassword', label: 'Confirmar contraseña', type: 'password', autoComplete: 'new-password' },
  ];

  return (
    <section className="registration" id="registro" aria-labelledby="registration-title">
      <h2 id="registration-title">Crear una cuenta</h2>
      <p className="registration-intro">
        Completa tus datos. La contraseña se protegerá antes de guardarse.
      </p>
      <form className="registration-form" onSubmit={handleSubmit} noValidate>
        {fields.map((field) => {
          const error = touched[field.name] ? errors[field.name] : null;
          const errorId = `${field.name}-error`;

          return (
            <label className="form-field" key={field.name} htmlFor={field.name}>
              {field.label}
              <input
                id={field.name}
                name={field.name}
                type={field.type}
                autoComplete={field.autoComplete}
                value={values[field.name]}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                required
              />
              {error && <span className="field-error" id={errorId}>{error}</span>}
            </label>
          );
        })}
        <button className="registration-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creando cuenta…' : 'Registrarme'}
        </button>
        {message && (
          <p className={`form-message ${message.type}`} role="status">
            {message.text}
          </p>
        )}
      </form>
    </section>
  );
}
