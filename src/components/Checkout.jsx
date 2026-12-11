import { useState } from 'react';
import { copFormatter } from '../constants/products.js';
import { apiUrl } from '../hooks/useVideojuegos.js';

const initialCustomer = {
  nombre_completo: '',
  email: '',
  telefono: '',
  direccion: '',
  ciudad: '',
  departamento: '',
};

export default function Checkout({ items, userSession }) {
  const [customer, setCustomer] = useState(() => ({
    ...initialCustomer,
    nombre_completo: [
      userSession?.user?.nombre,
      userSession?.user?.apellido,
    ].filter(Boolean).join(' '),
    email: userSession?.user?.email || '',
    telefono: userSession?.user?.telefono || '',
    direccion: userSession?.user?.direccion || '',
  }));
  const [checkout, setCheckout] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const localSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const subtotal = checkout?.subtotal_pesos ?? localSubtotal;
  const additionalCosts = checkout?.costos_adicionales_pesos ?? 0;
  const total = checkout?.total_pesos ?? subtotal + additionalCosts;
  const orderItems = items.map((item) => {
    const quoted = checkout?.items?.find((quotedItem) => quotedItem.product_id === item.productId);
    return {
      ...item,
      name: quoted?.name || item.name,
      quantity: quoted?.quantity || item.quantity,
      unitPrice: quoted?.unit_price || item.price,
      lineTotal: quoted?.line_total || item.price * item.quantity,
    };
  });

  function updateCustomer(event) {
    const { name, value } = event.target;
    setCustomer((current) => ({ ...current, [name]: value }));
    setCheckout(null);
    setError('');
  }

  async function preparePayment(event) {
    event.preventDefault();
    setCheckout(null);
    setError('');
    if (!items.length) return;
    if (items.some((item) => !Number.isInteger(item.productId))) {
      setError('El servidor no pudo confirmar los productos del catálogo. Recarga la tienda e intenta de nuevo.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${apiUrl}/checkout/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userSession.access_token}`,
        },
        body: JSON.stringify({
          ...customer,
          items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
        }),
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta de pago no válida.');
      }
      if (!response.ok) {
        const detail = Array.isArray(result.detail)
          ? result.detail.map((issue) => issue.msg).filter(Boolean).join(' ')
          : result.detail;
        throw new Error(typeof detail === 'string' ? detail : 'No se pudo preparar el pedido.');
      }
      setCheckout(result);
    } catch (requestError) {
      setError(requestError instanceof TypeError
        ? 'No se pudo conectar con el servidor. Inténtalo nuevamente.'
        : requestError.message || 'No se pudo preparar el pedido.');
    } finally {
      setIsLoading(false);
    }
  }

  async function simulatePayment() {
    setError('');
    setIsPaying(true);
    try {
      const response = await fetch(
        `${apiUrl}/checkout/orders/${encodeURIComponent(checkout.reference)}/simulate-payment`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${userSession.access_token}`,
          },
        },
      );
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta de simulación no válida.');
      }
      if (!response.ok) {
        throw new Error(typeof result.detail === 'string'
          ? result.detail
          : 'No se pudo completar la simulación del pago.');
      }
      window.location.hash = `#pago-resultado?id=${encodeURIComponent(checkout.reference)}`;
    } catch (requestError) {
      setError(requestError instanceof TypeError
        ? 'No se pudo conectar con el servidor. Inténtalo nuevamente.'
        : requestError.message || 'No se pudo completar la simulación del pago.');
    } finally {
      setIsPaying(false);
    }
  }

  if (!items.length) {
    return (
      <section className="shop-page checkout-page">
        <header className="shop-page-header">
          <p className="section-eyebrow">04 // CHECKOUT</p>
          <h1>Checkout</h1>
        </header>
        <p className="shop-empty-state">Agrega productos al carrito antes de iniciar el checkout.</p>
        <a className="store-primary-button" href="#productos">Explorar productos</a>
      </section>
    );
  }

  if (!userSession?.access_token) {
    return (
      <section className="shop-page checkout-page">
        <header className="shop-page-header">
          <p className="section-eyebrow">04 // CHECKOUT</p>
          <h1>Inicia sesión para continuar</h1>
          <p>Necesitamos asociar el pedido a tu cuenta para que puedas consultar su historial y estado.</p>
        </header>
        <a className="store-primary-button" href="#login?return=checkout">Iniciar sesión</a>
      </section>
    );
  }

  return (
    <section className="shop-page checkout-page" aria-labelledby="checkout-title">
      <a className="shop-back-link" href="#carrito">← Volver al carrito</a>
      <header className="shop-page-header">
        <p className="section-eyebrow">04 // CHECKOUT</p>
        <h1 id="checkout-title">Revisa tu pedido</h1>
        <p>Confirma tus datos de contacto y entrega y verifica el resumen antes del pago de demostración.</p>
      </header>

      <div className="checkout-layout">
        <div className="checkout-customer-panel">
          <form className="checkout-customer-form" onSubmit={preparePayment}>
            <h2>Datos del cliente</h2>
            <div className="checkout-fields">
              <label>
                <span>Nombre completo</span>
                <input
                  name="nombre_completo"
                  type="text"
                  autoComplete="name"
                  minLength="2"
                  maxLength="120"
                  required
                  disabled={isLoading || isPaying}
                  value={customer.nombre_completo}
                  onChange={updateCustomer}
                />
              </label>
              <label>
                <span>Correo electrónico</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isLoading || isPaying}
                  readOnly
                  value={customer.email}
                />
              </label>
              <label>
                <span>Número de contacto</span>
                <input
                  name="telefono"
                  type="tel"
                  autoComplete="tel-national"
                  minLength="7"
                  maxLength="20"
                  placeholder="Ej. 3001234567"
                  required
                  disabled={isLoading || isPaying}
                  value={customer.telefono}
                  onChange={updateCustomer}
                />
                <small>Escribe el número sin el indicativo +57.</small>
              </label>
              <label className="checkout-field-wide">
                <span>Dirección de entrega</span>
                <input
                  name="direccion"
                  type="text"
                  autoComplete="street-address"
                  minLength="3"
                  maxLength="200"
                  required
                  disabled={isLoading || isPaying}
                  value={customer.direccion}
                  onChange={updateCustomer}
                />
              </label>
              <label>
                <span>Ciudad</span>
                <input
                  name="ciudad"
                  type="text"
                  autoComplete="address-level2"
                  minLength="2"
                  maxLength="100"
                  required
                  disabled={isLoading || isPaying}
                  value={customer.ciudad}
                  onChange={updateCustomer}
                />
              </label>
              <label>
                <span>Departamento</span>
                <input
                  name="departamento"
                  type="text"
                  autoComplete="address-level1"
                  minLength="2"
                  maxLength="100"
                  required
                  disabled={isLoading || isPaying}
                  value={customer.departamento}
                  onChange={updateCustomer}
                />
              </label>
            </div>
            <p className="checkout-data-note">
              Estos datos se guardan junto al pedido de demostración para representar la información necesaria para una entrega.
            </p>
            <button type="submit" className="store-primary-button" disabled={isLoading || isPaying}>
              {isLoading ? 'Verificando pedido…' : 'Verificar pedido'}
            </button>
          </form>
          {error && <p className="form-message" role="alert">{error}</p>}
          {checkout && (
            <div className="simulation-payment">
              <p>Pedido verificado · referencia {checkout.reference}</p>
              <p>Demostración: este botón no realiza ningún cobro.</p>
              <button
                className="store-primary-button"
                type="button"
                onClick={simulatePayment}
                disabled={isPaying}
              >
                {isPaying ? 'Simulando pago…' : 'Confirmar pago simulado'}
              </button>
            </div>
          )}
        </div>

        <aside className="checkout-order-panel" aria-label="Resumen del pedido">
          <h2>Productos seleccionados</h2>
          <div className="checkout-order-items">
            {orderItems.map((item) => (
              <article className="checkout-order-item" key={item.cartKey}>
                <img src={item.image} alt="" />
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.quantity} × {copFormatter.format(item.unitPrice)}</p>
                </div>
                <strong>{copFormatter.format(item.lineTotal)}</strong>
              </article>
            ))}
          </div>
          <dl className="checkout-totals">
            <div><dt>Subtotal</dt><dd>{copFormatter.format(subtotal)}</dd></div>
            <div>
              <dt>Costos adicionales (envío)</dt>
              <dd>{copFormatter.format(additionalCosts)}</dd>
            </div>
            <div className="checkout-total">
              <dt>Total</dt><dd>{copFormatter.format(total)}</dd>
            </div>
          </dl>
          <p className="checkout-cost-note">
            El envío aparece en $0 COP solo como demostración; no es una cotización real. Precios, inventario y entrega están sujetos a confirmación.
          </p>
        </aside>
      </div>
      <p className="shop-disclaimer">
        Esta es una simulación local: no se solicitan datos de pago ni se realiza ningún cobro. Los precios son demostrativos.
      </p>
    </section>
  );
}
