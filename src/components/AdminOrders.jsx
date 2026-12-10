import { useEffect, useRef, useState } from 'react';
import { copFormatter } from '../constants/products.js';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const orderStatuses = [
  ['PENDING', 'Pendiente'],
  ['PROCESSING', 'En preparación'],
  ['SHIPPED', 'Enviado'],
  ['DELIVERED', 'Entregado'],
  ['CANCELLED', 'Cancelado'],
];
const paymentStatuses = [
  ['PENDING', 'Pendiente'],
  ['APPROVED', 'Aprobado'],
  ['DECLINED', 'Rechazado'],
  ['VOIDED', 'Cancelado'],
  ['ERROR', 'Error'],
];

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudo completar la solicitud de pedidos.');
    error.status = response.status;
    throw error;
  }
  return result;
}

async function adminRequest(token, path, options = {}) {
  return readResponse(await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  }));
}

function OrderDetailsDialog({ order, onClose, onStatusChange, isUpdating }) {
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
      className="admin-modal order-detail-modal"
      aria-labelledby="order-detail-title"
      onCancel={(event) => {
        if (isUpdating) event.preventDefault();
        else onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isUpdating) onClose();
      }}
    >
      <div className="admin-modal-heading">
        <h2 id="order-detail-title">Pedido {order.referencia}</h2>
        <button className="admin-modal-close" type="button" onClick={onClose} disabled={isUpdating}>
          <span aria-hidden="true">×</span>
          <span className="sr-only">Cerrar detalle</span>
        </button>
      </div>
      <div className="admin-modal-content">
        <p>
          {new Intl.DateTimeFormat('es-CO', {
            dateStyle: 'full',
            timeStyle: 'short',
          }).format(new Date(order.fecha_creacion))}
        </p>
        <h3>Cliente y entrega</h3>
        <dl className="admin-user-details">
          <div><dt>Nombre</dt><dd>{order.cliente.nombre_completo || '—'}</dd></div>
          <div><dt>Correo</dt><dd>{order.cliente.correo || '—'}</dd></div>
          <div><dt>Teléfono</dt><dd>{order.cliente.telefono || '—'}</dd></div>
          <div><dt>Dirección</dt><dd>{order.cliente.direccion || '—'}</dd></div>
          <div><dt>Ciudad</dt><dd>{order.cliente.ciudad || '—'}</dd></div>
          <div><dt>Departamento</dt><dd>{order.cliente.departamento || '—'}</dd></div>
        </dl>
        <h3>Productos</h3>
        <ul className="order-item-list">
          {order.items.map((item) => (
            <li key={`${order.referencia}-${item.product_id}`}>
              <span>{item.name} × {item.quantity}</span>
              <span>{copFormatter.format(item.line_total)}</span>
            </li>
          ))}
        </ul>
        <dl className="checkout-totals">
          <div><dt>Subtotal</dt><dd>{copFormatter.format(order.subtotal_centavos / 100)}</dd></div>
          <div><dt>Costos adicionales</dt><dd>{copFormatter.format(order.costos_adicionales_centavos / 100)}</dd></div>
          <div className="checkout-total"><dt>Total</dt><dd>{copFormatter.format(order.monto_centavos / 100)}</dd></div>
        </dl>
        <p>Estado del pago: <strong>{paymentStatuses.find(([value]) => value === order.estado_pago)?.[1] || order.estado_pago}</strong></p>
        <label className="order-status-control">
          Estado comercial del pedido
          <select
            value={order.estado_pedido}
            onChange={(event) => onStatusChange(event.target.value)}
            disabled={isUpdating}
          >
            {orderStatuses.map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>
    </dialog>
  );
}

function buildQuery(filters, includeSearch) {
  const query = new URLSearchParams();
  if (includeSearch && filters.busqueda.trim()) query.set('busqueda', filters.busqueda.trim());
  if (filters.fecha_desde) query.set('fecha_desde', filters.fecha_desde);
  if (filters.fecha_hasta) query.set('fecha_hasta', filters.fecha_hasta);
  if (includeSearch && filters.estado_pedido) query.set('estado_pedido', filters.estado_pedido);
  if (includeSearch && filters.estado_pago) query.set('estado_pago', filters.estado_pago);
  return query.toString();
}

export default function AdminOrders({ token, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [report, setReport] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [filters, setFilters] = useState({
    busqueda: '',
    estado_pedido: '',
    estado_pago: '',
    fecha_desde: '',
    fecha_hasta: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [updatingReference, setUpdatingReference] = useState('');

  async function loadOrders(currentFilters = filters) {
    setIsLoading(true);
    setError('');
    const listQuery = buildQuery(currentFilters, true);
    const reportQuery = buildQuery(currentFilters, false);
    try {
      const [orderResult, reportResult] = await Promise.all([
        adminRequest(token, `/admin/pedidos${listQuery ? `?${listQuery}` : ''}`),
        adminRequest(token, `/admin/pedidos/reportes${reportQuery ? `?${reportQuery}` : ''}`),
      ]);
      setOrders(orderResult);
      setReport(reportResult);
    } catch (requestError) {
      setError(requestError.message || 'No se pudieron cargar los pedidos.');
      if (requestError.status === 401) onLogout();
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [token]);

  async function showDetails(reference) {
    setError('');
    try {
      setSelectedOrder(await adminRequest(
        token,
        `/admin/pedidos/${encodeURIComponent(reference)}`,
      ));
    } catch (requestError) {
      setError(requestError.message || 'No se pudo cargar el detalle del pedido.');
      if (requestError.status === 401) onLogout();
    }
  }

  async function updateOrderStatus(reference, estadoPedido) {
    setUpdatingReference(reference);
    setError('');
    try {
      const updated = await adminRequest(
        token,
        `/admin/pedidos/${encodeURIComponent(reference)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ estado_pedido: estadoPedido }),
        },
      );
      setOrders((current) => current.map((order) => (
        order.referencia === reference ? updated : order
      )));
      setSelectedOrder(updated);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar el estado del pedido.');
      if (requestError.status === 401) onLogout();
    } finally {
      setUpdatingReference('');
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    loadOrders(filters);
  }

  return (
    <section className="admin-orders" aria-label="Gestión de pedidos">
      <div className="admin-toolbar">
        <p>Busca pedidos y filtra por estado o fecha.</p>
        <button
          className="admin-secondary-button"
          type="button"
          onClick={() => loadOrders()}
          disabled={isLoading}
        >
          Actualizar
        </button>
      </div>
      <form className="order-filters" onSubmit={applyFilters}>
        <label>
          Pedido o cliente
          <input
            value={filters.busqueda}
            onChange={(event) => setFilters((current) => ({ ...current, busqueda: event.target.value }))}
            placeholder="Referencia, nombre o correo"
            maxLength="120"
          />
        </label>
        <label>
          Estado del pedido
          <select value={filters.estado_pedido} onChange={(event) => setFilters((current) => ({ ...current, estado_pedido: event.target.value }))}>
            <option value="">Todos</option>
            {orderStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Estado del pago
          <select value={filters.estado_pago} onChange={(event) => setFilters((current) => ({ ...current, estado_pago: event.target.value }))}>
            <option value="">Todos</option>
            {paymentStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Desde
          <input type="date" value={filters.fecha_desde} onChange={(event) => setFilters((current) => ({ ...current, fecha_desde: event.target.value }))} />
        </label>
        <label>
          Hasta
          <input type="date" value={filters.fecha_hasta} onChange={(event) => setFilters((current) => ({ ...current, fecha_hasta: event.target.value }))} />
        </label>
        <button className="admin-secondary-button" type="submit" disabled={isLoading}>Filtrar</button>
      </form>

      {report && (
        <div className="order-report" aria-label="Reporte de ventas">
          <article><span>Pedidos en el período</span><strong>{report.total_pedidos}</strong></article>
          <article><span>Pagos aprobados</span><strong>{report.pedidos_aprobados}</strong></article>
          <article><span>Ventas aprobadas</span><strong>{copFormatter.format(report.ingresos_aprobados_centavos / 100)}</strong></article>
        </div>
      )}
      {error && <p className="form-message" role="alert">{error}</p>}
      {isLoading ? (
        <p role="status">Cargando pedidos…</p>
      ) : orders.length === 0 ? (
        <p>No hay pedidos que coincidan con estos filtros.</p>
      ) : (
        <div className="admin-record-list" aria-label="Pedidos registrados">
          {orders.map((order) => (
            <article className="admin-record order-admin-record" key={order.referencia}>
              <div className="admin-record-heading">
                <p>
                  <strong>{order.referencia}</strong>
                  <span>{order.cliente.nombre_completo || 'Cliente'} · {order.cliente.correo || 'Sin correo'}</span>
                  <span>{new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.fecha_creacion))}</span>
                </p>
                <strong>{copFormatter.format(order.monto_centavos / 100)}</strong>
              </div>
              <div className="order-admin-meta">
                <span>Pago: {paymentStatuses.find(([value]) => value === order.estado_pago)?.[1] || order.estado_pago}</span>
                <label>
                  Pedido
                  <select
                    value={order.estado_pedido}
                    onChange={(event) => updateOrderStatus(order.referencia, event.target.value)}
                    disabled={updatingReference === order.referencia || isLoading}
                  >
                    {orderStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
                <button className="admin-secondary-button" type="button" onClick={() => showDetails(order.referencia)}>
                  Ver detalle
                </button>
              </div>
              <ul className="order-item-list">
                {order.items.map((item) => (
                  <li key={`${order.referencia}-${item.product_id}`}>
                    <span>{item.name} × {item.quantity}</span>
                    <span>{copFormatter.format(item.line_total)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
      {selectedOrder && (
        <OrderDetailsDialog
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={(estadoPedido) => updateOrderStatus(selectedOrder.referencia, estadoPedido)}
          isUpdating={updatingReference === selectedOrder.referencia}
        />
      )}
    </section>
  );
}
