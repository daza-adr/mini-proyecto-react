import { useEffect, useState } from 'react';
import { copFormatter } from '../constants/products.js';
import { apiUrl } from '../hooks/useVideojuegos.js';

const orderStatusLabels = {
  PENDING: 'Pendiente',
  PROCESSING: 'En preparación',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

const paymentStatusLabels = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  DECLINED: 'Rechazado',
  VOIDED: 'Cancelado',
  ERROR: 'Error',
};

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudo cargar el historial de pedidos.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function MyOrders({ userSession, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userSession?.access_token) {
      setIsLoading(false);
      return undefined;
    }

    let isCurrent = true;
    fetch(`${apiUrl}/usuarios/me/pedidos`, {
      headers: { Authorization: `Bearer ${userSession.access_token}` },
    })
      .then(readResponse)
      .then((result) => {
        if (isCurrent) setOrders(result);
      })
      .catch((requestError) => {
        if (!isCurrent) return;
        setError(requestError.message || 'No se pudo cargar el historial de pedidos.');
        if (requestError.status === 401) onLogout();
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [userSession?.access_token, onLogout]);

  return (
    <section className="shop-page orders-page" aria-labelledby="my-orders-title">
      <header className="shop-page-header">
        <p className="section-eyebrow">CUENTA // HISTORIAL</p>
        <h1 id="my-orders-title">Mis pedidos</h1>
        <p>Consulta tus compras, su estado de entrega y el resultado del pago.</p>
      </header>
      {!userSession ? (
        <div className="shop-empty-state">
          <p>Inicia sesión para consultar los pedidos asociados a tu cuenta.</p>
          <a className="store-primary-button" href="#login">Iniciar sesión</a>
        </div>
      ) : isLoading ? (
        <p role="status">Cargando tus pedidos…</p>
      ) : error ? (
        <p className="form-message" role="alert">{error}</p>
      ) : orders.length === 0 ? (
        <div className="shop-empty-state">
          <p>Aún no tienes pedidos registrados en esta cuenta.</p>
          <a className="store-primary-button" href="#productos">Explorar productos</a>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <article className="order-card" key={order.referencia}>
              <header className="order-card-header">
                <div>
                  <p className="section-eyebrow">PEDIDO</p>
                  <h2>{order.referencia}</h2>
                  <time dateTime={order.fecha_creacion}>
                    {new Intl.DateTimeFormat('es-CO', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(order.fecha_creacion))}
                  </time>
                </div>
                <strong>{copFormatter.format(order.monto_centavos / 100)}</strong>
              </header>
              <ul className="order-item-list">
                {order.items.map((item) => (
                  <li key={`${order.referencia}-${item.product_id}`}>
                    <span>{item.name} × {item.quantity}</span>
                    <span>{copFormatter.format(item.line_total)}</span>
                  </li>
                ))}
              </ul>
              <div className="order-status-list">
                <p>Pedido: <strong>{orderStatusLabels[order.estado_pedido] || order.estado_pedido}</strong></p>
                <p>Pago: <strong>{paymentStatusLabels[order.estado_pago] || order.estado_pago}</strong></p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
