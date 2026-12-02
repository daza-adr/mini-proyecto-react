import { useEffect, useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function readResponse(response) {
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const detail = typeof result?.detail === 'string'
      ? result.detail
      : 'No se pudo completar la solicitud.';
    throw new Error(detail);
  }
  return result;
}

export default function AdminPanel({ token, onLogout }) {
  const [users, setUsers] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!token) return;

    let isCurrent = true;
    setIsLoading(true);
    fetch(`${apiUrl}/usuarios`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readResponse)
      .then((result) => {
        if (isCurrent) {
          setUsers(result);
          setMessage(null);
        }
      })
      .catch((error) => {
        if (isCurrent) {
          if (error.message.includes('sesión') || error.message.includes('iniciar sesión')) {
            endSession();
          }
          setMessage({ type: 'error', text: error.message });
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [token]);

  function endSession() {
    onLogout();
    setUsers([]);
    setEditingUser(null);
  }

  async function updateUser(event) {
    event.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${apiUrl}/usuarios/${editingUser.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombre: editingUser.nombre.trim(),
          email: editingUser.email.trim(),
          ...(editingUser.password ? { password: editingUser.password } : {}),
        }),
      });
      const updatedUser = await readResponse(response);
      setUsers((current) => current.map((user) => (
        user.id === updatedUser.id ? updatedUser : user
      )));
      setEditingUser(null);
      setMessage({ type: 'success', text: 'Los datos del usuario se actualizaron.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`¿Eliminar la cuenta de ${user.email}? Esta acción no se puede deshacer.`)) {
      return;
    }

    setIsLoading(true);
    setMessage(null);
    try {
      const response = await fetch(`${apiUrl}/usuarios/${user.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await readResponse(response);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setMessage({ type: 'success', text: 'La cuenta se eliminó.' });
    } catch (error) {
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
        Gestiona las cuentas de usuario. Esta zona es exclusiva del administrador.
      </p>

      {token && (
        <>
          <div className="admin-toolbar">
            <p>{users.length} {users.length === 1 ? 'perfil de jugador' : 'perfiles de jugador'}</p>
            <button className="admin-secondary-button" type="button" onClick={endSession}>
              Cerrar sesión
            </button>
          </div>
          {isLoading && <p role="status">Cargando…</p>}
          {!isLoading && users.length === 0 && <p>No hay cuentas registradas.</p>}
          {users.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Correo electrónico</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      {editingUser?.id === user.id ? (
                        <td colSpan="3">
                          <form className="admin-edit-form" onSubmit={updateUser}>
                            <label>
                              Nombre
                              <input
                                value={editingUser.nombre}
                                onChange={(event) => setEditingUser((current) => ({
                                  ...current,
                                  nombre: event.target.value,
                                }))}
                                required
                                minLength="2"
                                maxLength="80"
                              />
                            </label>
                            <label>
                              Correo electrónico
                              <input
                                type="email"
                                value={editingUser.email}
                                onChange={(event) => setEditingUser((current) => ({
                                  ...current,
                                  email: event.target.value,
                                }))}
                                required
                              />
                            </label>
                            <label>
                              Nueva contraseña (opcional)
                              <input
                                type="password"
                                autoComplete="new-password"
                                value={editingUser.password}
                                onChange={(event) => setEditingUser((current) => ({
                                  ...current,
                                  password: event.target.value,
                                }))}
                                minLength="8"
                              />
                            </label>
                            <div className="admin-actions">
                              <button className="admin-secondary-button" type="submit" disabled={isLoading}>
                                Guardar
                              </button>
                              <button
                                className="admin-secondary-button"
                                type="button"
                                onClick={() => setEditingUser(null)}
                              >
                                Cancelar
                              </button>
                            </div>
                          </form>
                        </td>
                      ) : (
                        <>
                          <td>{user.nombre}</td>
                          <td>{user.email}</td>
                          <td>
                            <div className="admin-actions">
                              <button
                                className="admin-secondary-button"
                                type="button"
                                onClick={() => setEditingUser({ ...user, password: '' })}
                              >
                                Editar
                              </button>
                              <button
                                className="admin-danger-button"
                                type="button"
                                onClick={() => deleteUser(user)}
                                disabled={isLoading}
                              >
                                Eliminar
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {message && (
        <p className={`form-message ${message.type}`} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
