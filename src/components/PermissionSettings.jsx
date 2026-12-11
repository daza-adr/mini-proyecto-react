import { useEffect, useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const permissionGroups = [
  {
    title: 'Acciones del empleado',
    fields: [
      ['empleado_dashboard', 'Ver el resumen y las métricas'],
      ['empleado_pedidos', 'Consultar y actualizar pedidos'],
      ['empleado_catalogo', 'Administrar videojuegos del catálogo'],
      ['empleado_clientes', 'Administrar cuentas de clientes'],
      ['empleado_servicios', 'Administrar servicios de la tienda'],
    ],
  },
  {
    title: 'Acciones del cliente',
    fields: [
      ['cliente_registro_inicio_sesion', 'Registrarse e iniciar sesión'],
      ['cliente_compras', 'Usar el carrito y completar compras'],
      ['cliente_historial_pedidos', 'Consultar sus propios pedidos'],
      ['cliente_chatbot', 'Usar el asistente de chat'],
    ],
  },
];

async function adminRequest(token, path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudieron actualizar los permisos.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function PermissionSettings({ token, onLogout, onUpdated }) {
  const [permissions, setPermissions] = useState(null);
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    adminRequest(token, '/admin/permisos')
      .then((result) => {
        if (isCurrent) setPermissions(result);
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

  async function savePermissions(event) {
    event.preventDefault();
    if (!permissions) return;
    setIsLoading(true);
    setMessage(null);
    try {
      const result = await adminRequest(token, '/admin/permisos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(permissions),
      });
      setPermissions(result);
      onUpdated(result);
      setMessage({ type: 'success', text: 'Los permisos se actualizaron.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section aria-labelledby="permission-settings-title">
      <h3 id="permission-settings-title">Permisos y funciones disponibles</h3>
      <p>Estos controles se aplican globalmente. Los cambios también se validan en el servidor.</p>
      {message && (
        <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      {isLoading && !permissions ? (
        <p role="status">Cargando permisos…</p>
      ) : permissions ? (
        <form className="registration-form" onSubmit={savePermissions}>
          {permissionGroups.map((group) => (
            <fieldset className="admin-permission-group" key={group.title}>
              <legend>{group.title}</legend>
              {group.fields.map(([field, label]) => (
                <label className="flex min-h-11 cursor-pointer items-center gap-3" key={field}>
                  <input
                    className="size-4 accent-[var(--accent-hover)]"
                    type="checkbox"
                    checked={permissions[field]}
                    onChange={(event) => setPermissions((current) => ({
                      ...current,
                      [field]: event.target.checked,
                    }))}
                    disabled={isLoading}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <button className="registration-submit" type="submit" disabled={isLoading}>
            {isLoading ? 'Guardando…' : 'Guardar permisos'}
          </button>
        </form>
      ) : (
        <p role="alert">No se pudieron cargar los permisos. Inténtalo nuevamente.</p>
      )}
    </section>
  );
}
