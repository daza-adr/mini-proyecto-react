import { useEffect, useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const emptyService = {
  nombre: '',
  descripcion: '',
  caracteristicas: '',
  condiciones: '',
  precio_centavos: '',
  icono: '◈',
};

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
      : 'No se pudo completar la solicitud de servicios.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function ServiceManagement({ token, onLogout }) {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    adminRequest(token, '/admin/servicios')
      .then((result) => {
        if (isCurrent) setServices(result);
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

  function startEdit(service) {
    setForm({
      nombre: service.nombre,
      descripcion: service.descripcion,
      caracteristicas: service.caracteristicas.join(', '),
      condiciones: service.condiciones,
      precio_centavos: service.precio_centavos ?? '',
      icono: service.icono,
    });
    setEditingId(service.id);
    setMessage(null);
  }

  async function saveService(event) {
    event.preventDefault();
    if (!form) return;
    setIsLoading(true);
    setMessage(null);
    const payload = {
      ...form,
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim(),
      caracteristicas: form.caracteristicas.split(',').map((feature) => feature.trim()).filter(Boolean),
      condiciones: form.condiciones.trim(),
      precio_centavos: form.precio_centavos === '' ? null : Number(form.precio_centavos),
      icono: form.icono.trim(),
      activo: true,
    };
    try {
      const service = await adminRequest(
        token,
        editingId === null ? '/admin/servicios' : `/admin/servicios/${editingId}`,
        {
          method: editingId === null ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      setServices((current) => (
        editingId === null
          ? [...current, service]
          : current.map((item) => (item.id === service.id ? service : item))
      ));
      setForm(null);
      setEditingId(null);
      setMessage({ type: 'success', text: 'El servicio se guardó.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  async function deactivateService(service) {
    if (!window.confirm(`¿Desactivar el servicio “${service.nombre}”?`)) return;
    setIsLoading(true);
    setMessage(null);
    try {
      await adminRequest(token, `/admin/servicios/${service.id}`, { method: 'DELETE' });
      setServices((current) => current.filter((item) => item.id !== service.id));
      setMessage({ type: 'success', text: 'El servicio se desactivó.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section aria-labelledby="service-management-title">
      <div className="admin-toolbar">
        <h3 id="service-management-title">Servicios de la tienda</h3>
        <button
          className="admin-secondary-button"
          type="button"
          onClick={() => { setForm({ ...emptyService }); setEditingId(null); setMessage(null); }}
          disabled={isLoading}
        >
          Crear servicio
        </button>
      </div>
      {message && (
        <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      {form && (
        <form className="admin-edit-form" onSubmit={saveService}>
          <label>Nombre
            <input value={form.nombre} maxLength={120} required onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))} />
          </label>
          <label>Descripción
            <textarea value={form.descripcion} maxLength={2000} required onChange={(event) => setForm((current) => ({ ...current, descripcion: event.target.value }))} />
          </label>
          <label>Características (separadas por comas)
            <input value={form.caracteristicas} maxLength={1000} required onChange={(event) => setForm((current) => ({ ...current, caracteristicas: event.target.value }))} />
          </label>
          <label>Condiciones
            <textarea value={form.condiciones} maxLength={2000} required onChange={(event) => setForm((current) => ({ ...current, condiciones: event.target.value }))} />
          </label>
          <label>Precio en centavos (opcional)
            <input type="number" min="0" step="1" value={form.precio_centavos} onChange={(event) => setForm((current) => ({ ...current, precio_centavos: event.target.value }))} />
          </label>
          <label>Ícono
            <input value={form.icono} maxLength={16} required onChange={(event) => setForm((current) => ({ ...current, icono: event.target.value }))} />
          </label>
          <div className="admin-actions">
            <button className="registration-submit" type="submit" disabled={isLoading}>Guardar servicio</button>
            <button className="admin-secondary-button" type="button" onClick={() => setForm(null)} disabled={isLoading}>Cancelar</button>
          </div>
        </form>
      )}
      {isLoading && services.length === 0 ? (
        <p role="status">Cargando servicios…</p>
      ) : services.length === 0 ? (
        <p>No hay servicios activos.</p>
      ) : (
        <div className="admin-record-list" aria-label="Servicios">
          {services.map((service) => (
            <article className="admin-record" key={service.id}>
              <div className="admin-record-heading">
                <p><strong>{service.nombre}</strong><span>{service.descripcion}</span></p>
                <div className="admin-actions">
                  <button className="admin-secondary-button" type="button" onClick={() => startEdit(service)} disabled={isLoading}>Editar</button>
                  <button className="admin-danger-button" type="button" onClick={() => deactivateService(service)} disabled={isLoading}>Desactivar</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
