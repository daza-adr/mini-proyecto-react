import { useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';
import { documentTypes } from '../constants/documents.js';

const initialValues = {
  nombre: '',
  apellido: '',
  tipo_documento: '',
  numero_documento: '',
  direccion: '',
  telefono: '',
  email: '',
  password: '',
  confirmPassword: '',
};

const registrationSteps = [
  { label: 'Datos personales', fields: ['nombre', 'apellido', 'tipo_documento', 'numero_documento'] },
  { label: 'Contacto', fields: ['direccion', 'telefono', 'email'] },
  { label: 'Seguridad', fields: ['password', 'confirmPassword'] },
];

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

function validate(values, acceptsDataTreatment) {
  const errors = {};
  const nombreLength = Array.from(values.nombre.trim()).length;
  const apellidoLength = Array.from(values.apellido.trim()).length;

  if (nombreLength < 2 || nombreLength > 30) {
    errors.nombre = 'Escribe un nombre de entre 2 y 30 caracteres.';
  }

  if (apellidoLength < 2 || apellidoLength > 30) {
    errors.apellido = 'Escribe un apellido de entre 2 y 30 caracteres.';
  }

  if (!values.tipo_documento) {
    errors.tipo_documento = 'Selecciona un tipo de documento.';
  }

  if (values.numero_documento.trim().length < 4 || values.numero_documento.trim().length > 30) {
    errors.numero_documento = 'Escribe un número de documento de entre 4 y 30 caracteres.';
  }

  if (values.direccion.trim().length < 3 || values.direccion.trim().length > 200) {
    errors.direccion = 'Escribe una dirección de entre 3 y 200 caracteres.';
  }

  if (values.telefono.trim().length < 7 || values.telefono.trim().length > 20) {
    errors.telefono = 'Escribe un teléfono de entre 7 y 20 caracteres.';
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

  if (!acceptsDataTreatment) {
    errors.dataTreatment = 'Debes autorizar el tratamiento de tus datos para crear la cuenta.';
  }

  return errors;
}

export default function RegistrationForm() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [acceptsDataTreatment, setAcceptsDataTreatment] = useState(false);
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const errors = validate(values, acceptsDataTreatment);
  const nombreLength = Array.from(values.nombre.trim()).length;
  const currentStep = registrationSteps[step];

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setTouched((current) => ({ ...current, [name]: true }));
    setMessage(null);
  }

  function handleBlur(event) {
    setTouched((current) => ({ ...current, [event.target.name]: true }));
  }

  function handleContinue() {
    const stepFields = step === registrationSteps.length - 1
      ? [...currentStep.fields, 'dataTreatment']
      : currentStep.fields;
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(stepFields.map((name) => [name, true])),
    }));
    if (stepFields.some((name) => errors[name])) return;
    setStep((current) => current + 1);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({
      nombre: true,
      apellido: true,
      tipo_documento: true,
      numero_documento: true,
      direccion: true,
      telefono: true,
      email: true,
      password: true,
      confirmPassword: true,
      dataTreatment: true,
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
          apellido: values.apellido.trim(),
          tipo_documento: values.tipo_documento,
          numero_documento: values.numero_documento.trim(),
          direccion: values.direccion.trim(),
          telefono: values.telefono.trim(),
          email: values.email.trim(),
          password: values.password,
          acepta_tratamiento_datos: acceptsDataTreatment,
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
      setAcceptsDataTreatment(false);
      setStep(0);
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
        { label: 'Entre 2 y 30 caracteres', met: nombreLength >= 2 && nombreLength <= 30 },
      ],
    },
    {
      name: 'apellido',
      label: 'Apellido',
      type: 'text',
      autoComplete: 'family-name',
      maxLength: 30,
      requirements: [
        {
          label: 'Entre 2 y 30 caracteres',
          met: Array.from(values.apellido.trim()).length >= 2
            && Array.from(values.apellido.trim()).length <= 30,
        },
      ],
    },
    {
      name: 'tipo_documento',
      label: 'Tipo de documento',
      type: 'select',
      options: documentTypes,
      requirements: [
        { label: 'Selecciona el tipo de documento', met: Boolean(values.tipo_documento) },
      ],
    },
    {
      name: 'numero_documento',
      label: 'Número de documento',
      type: 'text',
      autoComplete: 'off',
      maxLength: 30,
      requirements: [
        {
          label: 'Entre 4 y 30 caracteres',
          met: values.numero_documento.trim().length >= 4
            && values.numero_documento.trim().length <= 30,
        },
      ],
    },
    {
      name: 'direccion',
      label: 'Dirección',
      type: 'text',
      autoComplete: 'street-address',
      maxLength: 200,
      requirements: [
        {
          label: 'Entre 3 y 200 caracteres',
          met: values.direccion.trim().length >= 3 && values.direccion.trim().length <= 200,
        },
      ],
    },
    {
      name: 'telefono',
      label: 'Teléfono',
      type: 'tel',
      autoComplete: 'tel',
      maxLength: 20,
      requirements: [
        {
          label: 'Entre 7 y 20 caracteres',
          met: values.telefono.trim().length >= 7 && values.telefono.trim().length <= 20,
        },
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
      <p className="registration-step-indicator" aria-live="polite">
        Paso {step + 1} de {registrationSteps.length} · {currentStep.label}
      </p>
      <form className="registration-form" onSubmit={handleSubmit} noValidate>
        {fields.filter((field) => currentStep.fields.includes(field.name)).map((field) => {
          const error = touched[field.name] ? errors[field.name] : null;
          const errorId = `${field.name}-error`;
          const requirementsId = `${field.name}-requirements`;
          const showMissingRequirements = Boolean(touched[field.name]);

          return (
            <div className={`form-field registration-field registration-field-${field.name}`} key={field.name}>
              <label htmlFor={field.name}>{field.label}</label>
              {field.type === 'select' ? (
                <select
                  id={field.name}
                  name={field.name}
                  value={values[field.name]}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={Boolean(error)}
                  aria-describedby={`${requirementsId}${error ? ` ${errorId}` : ''}`}
                  required
                >
                  <option value="">Selecciona un tipo</option>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  id={field.name}
                  name={field.name}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  maxLength={field.maxLength}
                  value={values[field.name]}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={Boolean(error)}
                  aria-describedby={`${requirementsId}${error ? ` ${errorId}` : ''}`}
                  required
                />
              )}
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
        {step === registrationSteps.length - 1 && (
          <div className="registration-consent">
            <label htmlFor="data-treatment-consent">
              <input
                id="data-treatment-consent"
                type="checkbox"
                checked={acceptsDataTreatment}
                onChange={(event) => {
                  setAcceptsDataTreatment(event.target.checked);
                  setTouched((current) => ({ ...current, dataTreatment: true }));
                  setMessage(null);
                }}
                aria-invalid={Boolean(touched.dataTreatment && errors.dataTreatment)}
                aria-describedby={touched.dataTreatment && errors.dataTreatment ? 'data-treatment-error' : undefined}
                required
              />
              <span>
                Autorizo a DAZA GameStore a tratar mis datos personales para crear y administrar mi cuenta.
              </span>
            </label>
            {touched.dataTreatment && errors.dataTreatment && (
              <span className="field-error" id="data-treatment-error">
                {errors.dataTreatment}
              </span>
            )}
          </div>
        )}
        <div className="registration-step-actions">
          {step > 0 && (
            <button
              className="admin-secondary-button"
              type="button"
              onClick={() => setStep((current) => current - 1)}
              disabled={isSubmitting}
            >
              Atrás
            </button>
          )}
          {step < registrationSteps.length - 1 ? (
            <button className="registration-submit" type="button" onClick={handleContinue}>
              Continuar
            </button>
          ) : (
            <button className="registration-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
          )}
        </div>
        {message && (
          <p className={`form-message ${message.type}`} role="status">
            {message.text}{message.type === 'success' && <> <a href="#login">Iniciar sesión</a></>}
          </p>
        )}
      </form>
    </section>
  );
}
