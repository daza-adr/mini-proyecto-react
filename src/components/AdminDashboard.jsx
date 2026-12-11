import { useEffect, useState } from 'react';
import { copFormatter } from '../constants/products.js';

const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const paymentStatuses = [
  ['APPROVED', 'Aprobados'],
  ['PENDING', 'Pendientes'],
  ['DECLINED', 'Rechazados'],
  ['VOIDED', 'Cancelados'],
  ['ERROR', 'Con error'],
];

const compactCopFormatter = new Intl.NumberFormat('es-CO', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateRange(period) {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - period + 1);
  return {
    start: localDateKey(start),
    end: localDateKey(end),
  };
}

function formatDayLabel(dateKey, options) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', options).format(
    new Date(year, month - 1, day, 12),
  );
}

function buildDailySales(orders, from, to) {
  const days = [];
  const salesByDate = new Map();
  const currentDate = new Date(`${from}T12:00:00`);
  const endDate = new Date(`${to}T12:00:00`);

  while (currentDate <= endDate) {
    const key = localDateKey(currentDate);
    days.push({ date: key, revenue: 0, orders: 0 });
    currentDate.setDate(currentDate.getDate() + 1);
  }

  orders.forEach((order) => {
    if (order.estado_pago !== 'APPROVED') return;
    const date = String(order.fecha_creacion).slice(0, 10);
    const day = salesByDate.get(date) || { revenue: 0, orders: 0 };
    day.revenue += order.monto_centavos / 100;
    day.orders += 1;
    salesByDate.set(date, day);
  });

  return days.map((day) => ({
    ...day,
    ...(salesByDate.get(day.date) || {}),
  }));
}

function buildTopProducts(orders) {
  const productsById = new Map();
  orders.forEach((order) => {
    if (order.estado_pago !== 'APPROVED') return;
    order.items.forEach((item) => {
      const product = productsById.get(item.product_id) || {
        id: item.product_id,
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      product.quantity += item.quantity;
      product.revenue += item.line_total;
      productsById.set(item.product_id, product);
    });
  });
  return [...productsById.values()]
    .sort((first, second) => second.revenue - first.revenue)
    .slice(0, 5);
}

async function adminRequest(token, path) {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('El servidor devolvió una respuesta de estadísticas no válida.');
  }
  if (!response.ok) {
    const error = new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No se pudieron cargar las estadísticas de ventas.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function SalesTrendChart({ dailySales }) {
  const width = 720;
  const height = 250;
  const padding = { top: 16, right: 18, bottom: 42, left: 68 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxRevenue = Math.max(1, ...dailySales.map((day) => day.revenue));
  const points = dailySales.map((day, index) => ({
    ...day,
    x: padding.left + (dailySales.length > 1
      ? (index / (dailySales.length - 1)) * chartWidth
      : chartWidth / 2),
    y: padding.top + chartHeight - (day.revenue / maxRevenue) * chartHeight,
  }));
  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z`
    : '';
  const labelIndexes = [...new Set([
    0,
    Math.floor((points.length - 1) / 3),
    Math.floor(((points.length - 1) * 2) / 3),
    points.length - 1,
  ])].filter((index) => index >= 0);

  if (dailySales.every((day) => day.revenue === 0)) {
    return <p className="admin-chart-empty">No hay ventas aprobadas en este período.</p>;
  }

  return (
    <svg
      className="admin-sales-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Gráfico de ingresos diarios de ventas aprobadas"
      preserveAspectRatio="none"
    >
      {[0, 1, 2, 3].map((step) => {
        const y = padding.top + (chartHeight / 3) * step;
        const value = maxRevenue * (1 - step / 3);
        return (
          <g key={step}>
            <line className="admin-chart-gridline" x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
            <text className="admin-chart-axis-label" x={padding.left - 9} y={y + 4} textAnchor="end">
              {compactCopFormatter.format(value)}
            </text>
          </g>
        );
      })}
      <path className="admin-chart-area" d={areaPath} />
      <path className="admin-chart-line" d={linePath} />
      {points.map((point) => (
        point.revenue > 0 && (
          <circle className="admin-chart-point" cx={point.x} cy={point.y} r="3" key={point.date}>
            <title>
              {formatDayLabel(point.date, { dateStyle: 'medium' })}: {copFormatter.format(point.revenue)} · {point.orders} {point.orders === 1 ? 'venta' : 'ventas'}
            </title>
          </circle>
        )
      ))}
      {labelIndexes.map((index) => {
        const point = points[index];
        if (!point) return null;
        return (
          <text
            className="admin-chart-axis-label"
            x={point.x}
            y={height - 13}
            textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
            key={point.date}
          >
            {formatDayLabel(point.date, { day: '2-digit', month: 'short' })}
          </text>
        );
      })}
    </svg>
  );
}

export default function AdminDashboard({ token, onLogout }) {
  const [period, setPeriod] = useState(30);
  const [refreshKey, setRefreshKey] = useState(0);
  const [report, setReport] = useState(null);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const range = getDateRange(period);

  useEffect(() => {
    if (!token) return undefined;
    let isCurrent = true;
    const query = new URLSearchParams({
      fecha_desde: range.start,
      fecha_hasta: range.end,
    });

    setIsLoading(true);
    setError('');
    setReport(null);
    setOrders([]);
    Promise.all([
      adminRequest(token, `/admin/pedidos/reportes?${query}`),
      adminRequest(token, `/admin/pedidos/dashboard?${query}`),
    ])
      .then(([reportResult, orderResult]) => {
        if (!isCurrent) return;
        setReport(reportResult);
        setOrders(orderResult);
      })
      .catch((requestError) => {
        if (!isCurrent) return;
        setError(requestError.message || 'No se pudieron cargar las estadísticas.');
        if (requestError.status === 401) onLogout();
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [token, period, refreshKey]);

  const dailySales = buildDailySales(orders, range.start, range.end);
  const topProducts = buildTopProducts(orders);
  const paymentCounts = paymentStatuses.map(([value, label]) => ({
    value,
    label,
    count: report?.pagos_por_estado?.[value] || 0,
  }));
  const maxPaymentCount = Math.max(1, ...paymentCounts.map((item) => item.count));
  const latestOrders = [...orders]
    .sort((first, second) => (
      new Date(second.fecha_creacion).getTime() - new Date(first.fecha_creacion).getTime()
    ))
    .slice(0, 5);
  const revenue = (report?.ingresos_aprobados_centavos || 0) / 100;
  const approvedOrders = report?.pedidos_aprobados || 0;
  const totalOrders = report?.total_pedidos || 0;
  const averageTicket = approvedOrders ? revenue / approvedOrders : 0;
  const periodLabel = `${formatDayLabel(range.start, { day: 'numeric', month: 'short' })} – ${formatDayLabel(range.end, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <section className="admin-dashboard" aria-label="Dashboard de ventas">
      <div className="admin-dashboard-toolbar">
        <div>
          <h3>Resumen de ventas</h3>
          <p>{periodLabel} · Datos de demostración; no representan cobros reales.</p>
        </div>
        <div className="admin-dashboard-controls">
          <div className="admin-period-options" role="group" aria-label="Período de estadísticas">
            {[7, 30, 90].map((days) => (
              <button
                className={period === days ? 'is-active' : ''}
                type="button"
                aria-pressed={period === days}
                onClick={() => setPeriod(days)}
                key={days}
              >
                {days} días
              </button>
            ))}
          </div>
          <button
            className="admin-secondary-button"
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={isLoading}
          >
            Actualizar
          </button>
        </div>
      </div>

      {error && <p className="form-message" role="alert">{error}</p>}
      {isLoading && !report ? (
        <p className="admin-dashboard-loading" role="status">Cargando estadísticas…</p>
      ) : report ? (
        <>
          <div className="admin-dashboard-metrics">
            <article className="admin-metric-card">
              <span>Ventas aprobadas (simuladas)</span>
              <strong>{copFormatter.format(revenue)}</strong>
              <small>Ingresos registrados en el período</small>
            </article>
            <article className="admin-metric-card">
              <span>Pedidos registrados</span>
              <strong>{totalOrders}</strong>
              <small>Todos los estados de pago</small>
            </article>
            <article className="admin-metric-card">
              <span>Pagos aprobados</span>
              <strong>{approvedOrders}</strong>
              <small>
                {totalOrders ? `${Math.round((approvedOrders / totalOrders) * 100)}% de los pedidos` : 'Sin pedidos en el período'}
              </small>
            </article>
            <article className="admin-metric-card">
              <span>Ticket promedio</span>
              <strong>{copFormatter.format(averageTicket)}</strong>
              <small>Por pedido con pago aprobado</small>
            </article>
          </div>

          <div className="admin-dashboard-grid">
            <article className="admin-dashboard-card admin-sales-trend-card">
              <div className="admin-dashboard-card-heading">
                <div>
                  <h4>Ingresos en el tiempo</h4>
                  <p>Ventas aprobadas por día</p>
                </div>
                <span className="admin-chart-legend"><i /> Ingresos</span>
              </div>
              <SalesTrendChart dailySales={dailySales} />
            </article>

            <article className="admin-dashboard-card">
              <div className="admin-dashboard-card-heading">
                <div>
                  <h4>Estado de los pagos</h4>
                  <p>Distribución de pedidos registrados</p>
                </div>
              </div>
              {totalOrders === 0 ? (
                <p className="admin-chart-empty">Aún no hay pedidos registrados.</p>
              ) : (
                <div className="admin-payment-breakdown">
                  {paymentCounts.filter((item) => item.count > 0).map((item) => (
                    <div className={`admin-payment-row payment-${item.value.toLowerCase()}`} key={item.value}>
                      <div><span>{item.label}</span><strong>{item.count}</strong></div>
                      <div className="admin-payment-track" aria-hidden="true">
                        <i style={{ width: `${(item.count / maxPaymentCount) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="admin-dashboard-card">
              <div className="admin-dashboard-card-heading">
                <div>
                  <h4>Productos más vendidos</h4>
                  <p>Ordenados por ingresos aprobados</p>
                </div>
              </div>
              {topProducts.length === 0 ? (
                <p className="admin-chart-empty">No hay productos vendidos en este período.</p>
              ) : (
                <ol className="admin-top-products">
                  {topProducts.map((product, index) => (
                    <li key={product.id}>
                      <span className="admin-product-rank">{String(index + 1).padStart(2, '0')}</span>
                      <div className="admin-product-stat">
                        <div><strong>{product.name}</strong><span>{product.quantity} {product.quantity === 1 ? 'unidad' : 'unidades'}</span></div>
                        <div className="admin-product-track" aria-hidden="true">
                          <i style={{ width: `${(product.revenue / topProducts[0].revenue) * 100}%` }} />
                        </div>
                      </div>
                      <strong>{copFormatter.format(product.revenue)}</strong>
                    </li>
                  ))}
                </ol>
              )}
            </article>

            <article className="admin-dashboard-card">
              <div className="admin-dashboard-card-heading">
                <div>
                  <h4>Pedidos recientes</h4>
                  <p>Últimos registros del período</p>
                </div>
              </div>
              {latestOrders.length === 0 ? (
                <p className="admin-chart-empty">No hay pedidos recientes.</p>
              ) : (
                <ul className="admin-recent-orders">
                  {latestOrders.map((order) => (
                    <li key={order.referencia || order.fecha_creacion}>
                      <div>
                        <strong>Pedido {order.referencia || 'reciente'}</strong>
                        <span>{formatDayLabel(String(order.fecha_creacion).slice(0, 10), { day: 'numeric', month: 'short' })}</span>
                      </div>
                      <div>
                        <strong>{copFormatter.format(order.monto_centavos / 100)}</strong>
                        <span className={`admin-payment-label payment-${order.estado_pago.toLowerCase()}`}>
                          {paymentStatuses.find(([value]) => value === order.estado_pago)?.[1] || order.estado_pago}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        </>
      ) : null}
    </section>
  );
}
