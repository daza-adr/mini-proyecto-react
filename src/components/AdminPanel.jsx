import { useEffect, useRef, useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';
import { documentTypeLabels, documentTypes } from '../constants/documents.js';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const emptyUser = {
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
const emptyGame = {
  nombre: '',
  plataforma: 'PS5',
  genero: '',
  anio: new Date().getFullYear(),
  descripcion: '',
  imagen_url: '',
  precio_referencia: '',
  precio_tienda: '',
  copias: '',
  ventas_fecha: '',
  url_oficial: '',
};

async function readResponse(response) {
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const detail = typeof result?.detail === 'string'
      ? result.detail
      : Array.isArray(result?.detail)
        ? result.detail.map((issue) => issue.msg).join(' ')
        : 'No se pudo completar la solicitud.';
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }
  return result;
}

async function adminRequest(token, path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });
  return readResponse(response);
}

function AdminDialog({
  title,
  message,
  onClose,
  isLoading,
  children,
  dialogClassName = '',
  descriptionId,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`admin-modal ${dialogClassName}`}
      aria-labelledby="admin-form-dialog-title"
      aria-describedby={descriptionId}
      aria-modal="true"
      onCancel={(event) => {
        if (isLoading) {
          event.preventDefault();
        } else {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoading) onClose();
      }}
    >
      <div className="admin-modal-heading">
        <h3 id="admin-form-dialog-title">{title}</h3>
        <button
          className="admin-modal-close"
          type="button"
          aria-label="Cerrar formulario"
          onClick={onClose}
          disabled={isLoading}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="admin-modal-content">
        {message && (
          <p
            className={`form-message ${message.type}`}
            role={message.type === 'error' ? 'alert' : 'status'}
          >
            {message.text}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}

function UserForm({ value, onChange, onSubmit, onCancel, editing, isLoading }) {
  return (
    <form className="admin-edit-form" onSubmit={onSubmit}>
      <label>
        Nombre
        <input
          autoFocus
          value={value.nombre}
          onChange={(event) => onChange((current) => ({ ...current, nombre: event.target.value }))}
          required
          minLength="2"
          maxLength="30"
        />
      </label>
      <label>
        Apellido
        <input
          value={value.apellido}
          onChange={(event) => onChange((current) => ({ ...current, apellido: event.target.value }))}
          required={!editing}
          minLength="2"
          maxLength="30"
        />
      </label>
      <label>
        Tipo de documento
        <select
          value={value.tipo_documento}
          onChange={(event) => onChange((current) => ({ ...current, tipo_documento: event.target.value }))}
          required={!editing}
        >
          <option value="">Selecciona un tipo</option>
          {documentTypes.map((documentType) => (
            <option key={documentType.value} value={documentType.value}>
              {documentType.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Número de documento
        <input
          value={value.numero_documento}
          onChange={(event) => onChange((current) => ({ ...current, numero_documento: event.target.value }))}
          required={!editing}
          minLength="4"
          maxLength="30"
        />
      </label>
      <label>
        Dirección
        <input
          value={value.direccion}
          onChange={(event) => onChange((current) => ({ ...current, direccion: event.target.value }))}
          required={!editing}
          minLength="3"
          maxLength="200"
        />
      </label>
      <label>
        Teléfono
        <input
          type="tel"
          value={value.telefono}
          onChange={(event) => onChange((current) => ({ ...current, telefono: event.target.value }))}
          required={!editing}
          minLength="7"
          maxLength="20"
        />
      </label>
      <label>
        Correo electrónico
        <input
          type="email"
          value={value.email}
          onChange={(event) => onChange((current) => ({ ...current, email: event.target.value }))}
          required
          maxLength="254"
        />
      </label>
      <label>
        {editing ? 'Nueva contraseña (opcional)' : 'Contraseña'}
        <input
          type="password"
          autoComplete="new-password"
          value={value.password}
          onChange={(event) => onChange((current) => ({ ...current, password: event.target.value }))}
          required={!editing}
          minLength="8"
        />
        <span className="text-xs font-normal text-[var(--text-muted)]">
          Mínimo 8 caracteres, mayúscula, minúscula y número.
        </span>
      </label>
      <label>
        Confirmar contraseña
        <input
          type="password"
          autoComplete="new-password"
          value={value.confirmPassword}
          onChange={(event) => onChange((current) => ({ ...current, confirmPassword: event.target.value }))}
          required={!editing || Boolean(value.password)}
          minLength="8"
        />
      </label>
      <div className="admin-actions">
        <button className="admin-secondary-button" type="submit" disabled={isLoading}>
          {isLoading ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear usuario'}
        </button>
        <button className="admin-secondary-button" type="button" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function GameForm({ value, onChange, onSubmit, onCancel, editing, isLoading }) {
  const inputClass = 'min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface-input)] px-2.5 py-2 text-sm text-[var(--text)]';
  const localImageIsUnchanged = editing?.imagen_url.startsWith('asset:');

  return (
    <form className="admin-edit-form" onSubmit={onSubmit}>
      <label>
        Título
        <input
          autoFocus
          value={value.nombre}
          onChange={(event) => onChange((current) => ({ ...current, nombre: event.target.value }))}
          className={inputClass}
          required
          minLength="2"
          maxLength="120"
        />
      </label>
      <label>
        Plataforma
        <input
          value={value.plataforma}
          onChange={(event) => onChange((current) => ({ ...current, plataforma: event.target.value }))}
          className={inputClass}
          required
          maxLength="100"
          placeholder="PS5"
        />
      </label>
      <label>
        Género
        <input
          value={value.genero}
          onChange={(event) => onChange((current) => ({ ...current, genero: event.target.value }))}
          className={inputClass}
          required
          maxLength="100"
        />
      </label>
      <label>
        Año de lanzamiento
        <input
          type="number"
          value={value.anio}
          onChange={(event) => onChange((current) => ({ ...current, anio: event.target.value }))}
          className={inputClass}
          min="1970"
          max="2100"
          required
        />
      </label>
      <label className="md:col-span-2">
        Descripción
        <textarea
          value={value.descripcion}
          onChange={(event) => onChange((current) => ({ ...current, descripcion: event.target.value }))}
          className={`${inputClass} min-h-24 resize-y`}
          required
          maxLength="1200"
        />
      </label>
      <label className="md:col-span-2">
        URL pública de imagen
        <input
          type="url"
          value={value.imagen_url}
          onChange={(event) => onChange((current) => ({ ...current, imagen_url: event.target.value }))}
          className={inputClass}
          required={!localImageIsUnchanged}
          placeholder={localImageIsUnchanged ? 'Imagen actual del catálogo; vacío para conservarla' : 'https://...'}
        />
        {localImageIsUnchanged && (
          <span className="text-xs font-normal text-[var(--text-muted)]">
            Deja este campo vacío para mantener la imagen actual.
          </span>
        )}
      </label>
      <label>
        Precio de referencia (COP)
        <input
          type="number"
          value={value.precio_referencia}
          onChange={(event) => onChange((current) => ({ ...current, precio_referencia: event.target.value }))}
          className={inputClass}
          min="1"
          step="1"
          required
        />
      </label>
      <label>
        Precio de tienda (COP)
        <input
          type="number"
          value={value.precio_tienda}
          onChange={(event) => onChange((current) => ({ ...current, precio_tienda: event.target.value }))}
          className={inputClass}
          min="1"
          step="1"
          required
        />
      </label>
      <label>
        Ventas reportadas (opcional)
        <input
          value={value.copias}
          onChange={(event) => onChange((current) => ({ ...current, copias: event.target.value }))}
          className={inputClass}
          maxLength="100"
        />
      </label>
      <label>
        Fecha de ventas (opcional)
        <input
          value={value.ventas_fecha}
          onChange={(event) => onChange((current) => ({ ...current, ventas_fecha: event.target.value }))}
          className={inputClass}
          maxLength="120"
        />
      </label>
      <label className="md:col-span-2">
        Sitio oficial (opcional)
        <input
          type="url"
          value={value.url_oficial}
          onChange={(event) => onChange((current) => ({ ...current, url_oficial: event.target.value }))}
          className={inputClass}
          placeholder="https://..."
        />
      </label>
      <div className="admin-actions md:col-span-2">
        <button className="admin-secondary-button" type="submit" disabled={isLoading}>
          {isLoading ? 'Guardando…' : editing ? 'Guardar cambios' : 'Añadir videojuego'}
        </button>
        <button className="admin-secondary-button" type="button" onClick={onCancel} disabled={isLoading}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function AdminPanel({ token, onLogout }) {
  const [users, setUsers] = useState([]);
  const [games, setGames] = useState([]);
  const [activeTab, setActiveTab] = useState('users');
  const [userForm, setUserForm] = useState(null);
  const [editingUserId, setEditingUserId] = useState(null);
  const [gameForm, setGameForm] = useState(null);
  const [editingGame, setEditingGame] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!token) return undefined;

    let isCurrent = true;
    setIsLoading(true);
    Promise.all([
      adminRequest(token, '/usuarios'),
      adminRequest(token, '/admin/videojuegos'),
    ])
      .then(([userResult, gameResult]) => {
        if (!isCurrent) return;
        setUsers(userResult);
        setGames(gameResult);
        setMessage(null);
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
  }, [token]);

  function closeUserForm() {
    setUserForm(null);
    setEditingUserId(null);
    setMessage(null);
  }

  function closeGameForm() {
    setGameForm(null);
    setEditingGame(null);
    setMessage(null);
  }

  function startCreateUser() {
    setUserForm({ ...emptyUser });
    setEditingUserId(null);
    setMessage(null);
  }

  function startEditUser(user) {
    setUserForm({
      nombre: user.nombre,
      apellido: user.apellido || '',
      tipo_documento: user.tipo_documento || '',
      numero_documento: user.numero_documento || '',
      direccion: user.direccion || '',
      telefono: user.telefono || '',
      email: user.email,
      password: '',
      confirmPassword: '',
    });
    setEditingUserId(user.id);
    setMessage(null);
  }

  function startCreateGame() {
    setGameForm({ ...emptyGame });
    setEditingGame(null);
    setMessage(null);
  }

  function startEditGame(game) {
    setEditingGame(game);
    setGameForm({
      nombre: game.nombre,
      plataforma: game.plataforma,
      genero: game.genero,
      anio: game.anio,
      descripcion: game.descripcion,
      imagen_url: game.imagen_url.startsWith('asset:') ? '' : game.imagen_url,
      precio_referencia: game.precio_referencia,
      precio_tienda: game.precio_tienda,
      copias: game.copias || '',
      ventas_fecha: game.ventas_fecha || '',
      url_oficial: game.url_oficial || '',
    });
    setMessage(null);
  }

  async function saveUser(event) {
    event.preventDefault();
    setMessage(null);
    const isEditing = editingUserId !== null;

    if (
      (!isEditing || userForm.password || userForm.confirmPassword)
      && userForm.password !== userForm.confirmPassword
    ) {
      setMessage({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }

    setIsLoading(true);

    try {
      const payload = {
        nombre: userForm.nombre.trim(),
        email: userForm.email.trim(),
        ...(!isEditing || userForm.apellido.trim()
          ? { apellido: userForm.apellido.trim() }
          : {}),
        ...(!isEditing || userForm.tipo_documento
          ? { tipo_documento: userForm.tipo_documento }
          : {}),
        ...(!isEditing || userForm.numero_documento.trim()
          ? { numero_documento: userForm.numero_documento.trim() }
          : {}),
        ...(!isEditing || userForm.direccion.trim()
          ? { direccion: userForm.direccion.trim() }
          : {}),
        ...(!isEditing || userForm.telefono.trim()
          ? { telefono: userForm.telefono.trim() }
          : {}),
        ...(userForm.password ? { password: userForm.password } : {}),
      };
      const result = await adminRequest(
        token,
        isEditing ? `/usuarios/${editingUserId}` : '/admin/usuarios',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      setUsers((current) => (
        isEditing
          ? current.map((user) => (user.id === result.id ? result : user))
          : [...current, result]
      ));
      closeUserForm();
      setMessage({
        type: 'success',
        text: isEditing ? 'Los datos del usuario se actualizaron.' : 'La cuenta de usuario se creó.',
      });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  function requestUserDeletion(user) {
    setMessage(null);
    setDeleteTarget({ type: 'user', item: user });
  }

  async function saveGame(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);
    const isEditing = Boolean(editingGame);

    try {
      const payload = {
        ...gameForm,
        nombre: gameForm.nombre.trim(),
        plataforma: gameForm.plataforma.trim(),
        genero: gameForm.genero.trim(),
        descripcion: gameForm.descripcion.trim(),
        imagen_url: gameForm.imagen_url.trim() || editingGame?.imagen_url,
        anio: Number(gameForm.anio),
        precio_referencia: Number(gameForm.precio_referencia),
        precio_tienda: Number(gameForm.precio_tienda),
        copias: gameForm.copias.trim() || null,
        ventas_fecha: gameForm.ventas_fecha.trim() || null,
        url_oficial: gameForm.url_oficial.trim() || null,
      };
      const result = await adminRequest(
        token,
        isEditing ? `/admin/videojuegos/${editingGame.id}` : '/admin/videojuegos',
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      setGames((current) => (
        isEditing
          ? current.map((game) => (game.id === result.id ? result : game))
          : [...current, result]
      ));
      closeGameForm();
      setMessage({
        type: 'success',
        text: isEditing ? 'El videojuego se actualizó.' : 'El videojuego se añadió al catálogo.',
      });
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  function requestGameDeletion(game) {
    setMessage(null);
    setDeleteTarget({ type: 'game', item: game });
  }

  function closeDeleteDialog() {
    if (isLoading) return;
    setDeleteTarget(null);
    setMessage(null);
  }

  async function confirmDeletion() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsLoading(true);
    setMessage(null);

    try {
      if (target.type === 'user') {
        await adminRequest(token, `/usuarios/${target.item.id}`, { method: 'DELETE' });
        setUsers((current) => current.filter((item) => item.id !== target.item.id));
        if (editingUserId === target.item.id) closeUserForm();
        setMessage({ type: 'success', text: 'La cuenta se eliminó.' });
      } else {
        await adminRequest(token, `/admin/videojuegos/${target.item.id}`, { method: 'DELETE' });
        setGames((current) => current.filter((item) => item.id !== target.item.id));
        if (editingGame?.id === target.item.id) closeGameForm();
        setMessage({ type: 'success', text: 'El videojuego se eliminó del catálogo.' });
      }
      setDeleteTarget(null);
    } catch (error) {
      if (error.status === 401) onLogout();
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="admin-panel" id="administracion" aria-labelledby="admin-title">
      <div className="admin-panel-heading">
        <img className="brand-logo brand-logo-admin" src={brandLogo} alt="" />
        <div>
          <p className="section-eyebrow">DAZA GAMESTORE // ADMIN</p>
          <h2 id="admin-title">Panel de administración</h2>
        </div>
      </div>
      <p className="admin-intro">
        Gestiona las cuentas de usuario y el catálogo de videojuegos.
      </p>

      <div className="admin-toolbar">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Secciones de administración">
          <button
            className={`admin-secondary-button ${activeTab === 'users' ? 'border-[var(--accent-hover)] text-[var(--accent-text)]' : ''}`}
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => { setActiveTab('users'); setMessage(null); }}
          >
            Usuarios ({users.length})
          </button>
          <button
            className={`admin-secondary-button ${activeTab === 'games' ? 'border-[var(--accent-hover)] text-[var(--accent-text)]' : ''}`}
            type="button"
            role="tab"
            aria-selected={activeTab === 'games'}
            onClick={() => { setActiveTab('games'); setMessage(null); }}
          >
            Videojuegos ({games.length})
          </button>
        </div>
        <button className="admin-secondary-button" type="button" onClick={onLogout}>
          Cerrar sesión
        </button>
      </div>

      {isLoading && users.length === 0 && games.length === 0 && <p role="status">Cargando datos…</p>}

      {activeTab === 'users' && (
        <>
          <div className="admin-toolbar">
            <p>{users.length} {users.length === 1 ? 'perfil de jugador' : 'perfiles de jugador'}</p>
            <button
              className="admin-secondary-button"
              type="button"
              onClick={startCreateUser}
              disabled={isLoading}
            >
              Crear usuario
            </button>
          </div>
          {userForm && (
            <AdminDialog
              title={editingUserId === null ? 'Crear una cuenta de usuario' : 'Editar cuenta'}
              message={message}
              onClose={closeUserForm}
              isLoading={isLoading}
            >
              <UserForm
                value={userForm}
                onChange={setUserForm}
                onSubmit={saveUser}
                onCancel={closeUserForm}
                editing={editingUserId !== null}
                isLoading={isLoading}
              />
            </AdminDialog>
          )}
          {users.length === 0 && !isLoading ? (
            <p>No hay cuentas registradas.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table min-w-[1100px]">
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Apellido</th>
                    <th scope="col">Tipo de documento</th>
                    <th scope="col">Número de documento</th>
                    <th scope="col">Dirección</th>
                    <th scope="col">Teléfono</th>
                    <th scope="col">Correo electrónico</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>{user.nombre}</td>
                      <td>{user.apellido || '—'}</td>
                      <td>{documentTypeLabels[user.tipo_documento] || '—'}</td>
                      <td>{user.numero_documento || '—'}</td>
                      <td>{user.direccion || '—'}</td>
                      <td>{user.telefono || '—'}</td>
                      <td>{user.email}</td>
                      <td>
                        <div className="admin-actions">
                          <button
                            className="admin-secondary-button"
                            type="button"
                            onClick={() => startEditUser(user)}
                            disabled={isLoading}
                          >
                            Editar
                          </button>
                          <button
                            className="admin-danger-button"
                            type="button"
                            onClick={() => requestUserDeletion(user)}
                            disabled={isLoading}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'games' && (
        <>
          <div className="admin-toolbar">
            <p>{games.length} {games.length === 1 ? 'videojuego' : 'videojuegos'} en el catálogo</p>
            <button
              className="admin-secondary-button"
              type="button"
              onClick={startCreateGame}
              disabled={isLoading}
            >
              Añadir videojuego
            </button>
          </div>
          {gameForm && (
            <AdminDialog
              title={editingGame ? `Editar ${editingGame.nombre}` : 'Añadir un videojuego al catálogo'}
              message={message}
              onClose={closeGameForm}
              isLoading={isLoading}
            >
              <GameForm
                value={gameForm}
                onChange={setGameForm}
                onSubmit={saveGame}
                onCancel={closeGameForm}
                editing={editingGame}
                isLoading={isLoading}
              />
            </AdminDialog>
          )}
          {games.length === 0 && !isLoading ? (
            <p>No hay videojuegos en el catálogo.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table min-w-[760px]">
                <thead>
                  <tr>
                    <th scope="col">Juego</th>
                    <th scope="col">Plataforma</th>
                    <th scope="col">Precio de tienda</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((game) => (
                    <tr key={game.id}>
                      <td>
                        <strong className="text-[var(--text)]">{game.nombre}</strong>
                        <span className="block text-xs text-[var(--text-muted)]">{game.genero} · {game.anio}</span>
                      </td>
                      <td>{game.plataforma}</td>
                      <td>{new Intl.NumberFormat('es-CO', {
                        style: 'currency',
                        currency: 'COP',
                        maximumFractionDigits: 0,
                      }).format(game.precio_tienda)}</td>
                      <td>
                        <div className="admin-actions">
                          <button
                            className="admin-secondary-button"
                            type="button"
                            onClick={() => startEditGame(game)}
                            disabled={isLoading}
                          >
                            Editar
                          </button>
                          <button
                            className="admin-danger-button"
                            type="button"
                            onClick={() => requestGameDeletion(game)}
                            disabled={isLoading}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <AdminDialog
          title={deleteTarget.type === 'user' ? 'Eliminar usuario' : 'Eliminar videojuego'}
          message={message}
          onClose={closeDeleteDialog}
          isLoading={isLoading}
          dialogClassName="admin-confirm-modal"
          descriptionId="admin-delete-description"
        >
          <p className="admin-confirm-description" id="admin-delete-description">
            {deleteTarget.type === 'user'
              ? `¿Eliminar la cuenta de ${deleteTarget.item.email}?`
              : `¿Eliminar “${deleteTarget.item.nombre}” del catálogo?`}
            {' '}Esta acción no se puede deshacer.
          </p>
          <div className="admin-confirm-actions">
            <button
              className="admin-secondary-button"
              type="button"
              onClick={closeDeleteDialog}
              disabled={isLoading}
              autoFocus
            >
              Cancelar
            </button>
            <button
              className="admin-danger-button"
              type="button"
              onClick={confirmDeletion}
              disabled={isLoading}
            >
              {isLoading ? 'Eliminando…' : 'Sí, eliminar'}
            </button>
          </div>
        </AdminDialog>
      )}

      {message && !userForm && !gameForm && !deleteTarget && (
        <p className={`form-message ${message.type}`} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
