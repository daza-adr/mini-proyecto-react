import { useEffect, useState } from 'react';
import AccountPermissionEditor from './AccountPermissionEditor.jsx';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function adminRequest(token, path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(typeof result?.detail === 'string'
      ? result.detail
      : 'No se pudo completar la solicitud de empleados.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function EmployeeManagement({ token, onLogout }) {
  const [employees, setEmployees] = useState([]);
  const [globalPermissions, setGlobalPermissions] = useState(null);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);
  const [form, setForm] = useState({ nombre: '', email: '', password: '' });
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    Promise.all([
      adminRequest(token, '/admin/empleados'),
      adminRequest(token, '/admin/permisos'),
    ])
      .then(([result, permissionResult]) => {
        if (isCurrent) setEmployees(result);
        if (isCurrent) setGlobalPermissions(permissionResult);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (error.status === 401) onLogout();
        setMessage({ type: 'error', text: error.message });
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [token, onLogout]);

  async function createEmployee(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);
    try {
      const employee = await adminRequest(token, '/admin/empleados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          password: form.password,
        }),
      });
      setEmployees((current) => [...current, employee]);
      setForm({ nombre: '', email: '', password: '' });
      setMessage({ type: 'success', text: 'La cuenta de empleado se creó.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  async function deleteEmployee(employee) {
    if (!window.confirm(`¿Eliminar la cuenta de ${employee.nombre}?`)) return;
    setIsLoading(true);
    setMessage(null);
    try {
      await adminRequest(token, `/admin/empleados/${employee.id}`, { method: 'DELETE' });
      setEmployees((current) => current.filter((item) => item.id !== employee.id));
      setMessage({ type: 'success', text: 'La cuenta de empleado se eliminó.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section aria-labelledby="employee-management-title">
      <div className="admin-toolbar">
        <div>
          <h3 id="employee-management-title">Cuentas de empleado</h3>
          <p>Los permisos globales se configuran en Permisos; aquí puedes restringirlos para cada empleado.</p>
        </div>
      </div>
      {message && (
        <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      <form className="admin-edit-form" onSubmit={createEmployee}>
        <label>
          Nombre
          <input
            value={form.nombre}
            onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))}
            minLength={2}
            maxLength={60}
            required
          />
        </label>
        <label>
          Correo electrónico
          <input
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            maxLength={254}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            minLength={8}
            required
          />
          <small>Mínimo 8 caracteres, con mayúscula, minúscula y número.</small>
        </label>
        <button className="registration-submit" type="submit" disabled={isLoading}>
          Crear empleado
        </button>
      </form>
      {isLoading && employees.length === 0 ? (
        <p role="status">Cargando empleados…</p>
      ) : employees.length === 0 ? (
        <p>No hay cuentas de empleado.</p>
      ) : (
        <div className="admin-record-list" aria-label="Empleados">
          {employees.map((employee) => (
            <article className="admin-record" key={employee.id}>
              <div className="admin-record-heading">
                <p><strong>{employee.nombre}</strong><span>{employee.email}</span></p>
                <button
                  className="admin-danger-button"
                  type="button"
                  onClick={() => deleteEmployee(employee)}
                  disabled={isLoading}
                >
                  Eliminar
                </button>
              </div>
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => setExpandedEmployeeId((current) => (
                  current === employee.id ? null : employee.id
                ))}
              >
                {expandedEmployeeId === employee.id ? 'Ocultar permisos' : 'Permisos individuales'}
              </button>
              {expandedEmployeeId === employee.id && globalPermissions && (
                <AccountPermissionEditor
                  accountId={employee.id}
                  accountType="employee"
                  token={token}
                  globalPermissions={globalPermissions}
                  onLogout={onLogout}
                />
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
