import { useEffect, useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const permissionFields = {
  employee: [
    ['empleado_dashboard', 'Ver el resumen y las métricas'],
    ['empleado_pedidos', 'Consultar y actualizar pedidos'],
    ['empleado_catalogo', 'Administrar videojuegos del catálogo'],
    ['empleado_clientes', 'Administrar cuentas de clientes'],
    ['empleado_servicios', 'Administrar servicios de la tienda'],
  ],
  customer: [
    ['cliente_registro_inicio_sesion', 'Iniciar sesión y recuperar acceso'],
    ['cliente_compras', 'Usar el carrito y completar compras'],
    ['cliente_historial_pedidos', 'Consultar sus propios pedidos'],
    ['cliente_chatbot', 'Usar el asistente de chat'],
  ],
};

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
      : 'No se pudieron actualizar los permisos de esta cuenta.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function AccountPermissionEditor({
  accountId,
  accountType,
  token,
  globalPermissions,
  onLogout,
}) {
  const [permissions, setPermissions] = useState(null);
  const [savingField, setSavingField] = useState('');
  const [message, setMessage] = useState(null);
  const fields = permissionFields[accountType];
  const path = `/admin/${accountType === 'employee' ? 'empleados' : 'usuarios'}/${accountId}/permisos`;

  useEffect(() => {
    let isCurrent = true;
    adminRequest(token, path)
      .then((result) => {
        if (isCurrent) setPermissions(result);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (error.status === 401) onLogout();
        setMessage({ type: 'error', text: error.message });
      });
    return () => {
      isCurrent = false;
    };
  }, [token, path, onLogout]);

  async function updatePermission(field, value) {
    setSavingField(field);
    setMessage(null);
    try {
      const updated = await adminRequest(token, path, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });
      setPermissions(updated);
      setMessage({ type: 'success', text: 'El permiso individual quedó guardado.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setSavingField('');
    }
  }

  return (
    <fieldset className="admin-permission-group">
      <legend>Permisos individuales</legend>
      <p>Estos permisos solo restringen las funciones permitidas globalmente.</p>
      {accountType === 'customer' && (
        <p>El registro de nuevas cuentas se controla de forma global.</p>
      )}
      {!permissions && !message && <p role="status">Cargando permisos…</p>}
      {message && (
        <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      {permissions && fields.map(([field, label]) => {
        const globallyEnabled = globalPermissions?.[field] !== false;
        return (
          <label className="flex min-h-11 cursor-pointer items-center gap-3" key={field}>
            <input
              className="size-4 accent-[var(--accent-hover)]"
              type="checkbox"
              checked={permissions[field]}
              onChange={(event) => updatePermission(field, event.target.checked)}
              disabled={!globallyEnabled || Boolean(savingField)}
            />
            <span>{label}{!globallyEnabled ? ' (bloqueado globalmente)' : ''}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
