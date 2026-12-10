import { useEffect, useRef, useState } from 'react';
import { copFormatter } from '../constants/products.js';
import { apiUrl } from '../hooks/useVideojuegos.js';

function WompiCheckoutButton({ checkout }) {
  const formRef = useRef(null);
  const [scriptError, setScriptError] = useState('');

  useEffect(() => {
    const form = formRef.current;
    if (!form) return undefined;
    const script = document.createElement('script');
    script.src = 'https://checkout.wompi.co/widget.js';
    script.async = true;
    script.setAttribute('data-render', 'button');
    script.setAttribute('data-public-key', checkout.public_key);
    script.setAttribute('data-currency', checkout.currency);
    script.setAttribute('data-amount-in-cents', String(checkout.amount_in_cents));
    script.setAttribute('data-reference', checkout.reference);
    script.setAttribute('data-signature:integrity', checkout.signature);
    script.setAttribute('data-redirect-url', checkout.redirect_url);
    script.setAttribute('data-customer-data:email', checkout.email);
    script.onerror = () => setScriptError('No se pudo cargar el checkout seguro de Wompi. Intenta nuevamente.');
    form.appendChild(script);
    return () => {
      form.replaceChildren();
    };
  }, [checkout]);

  return (
    <>
      {scriptError && <p className="form-message" role="alert">{scriptError}</p>}
      <form className="wompi-checkout-form" ref={formRef} aria-label="Pago seguro de Wompi" />
    </>
  );
}

export default function Cart({ items, onUpdateQuantity, onRemoveItem, onClearCart, userEmail }) {
  const [email, setEmail] = useState(userEmail || '');
  const [checkout, setCheckout] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  async function startCheckout(event) {
    event.preventDefault();
    setError('');
    setCheckout(null);
    if (items.some((item) => !Number.isInteger(item.productId))) {
      setError('El servidor no pudo confirmar los productos del catálogo. Recarga la tienda e intenta de nuevo.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${apiUrl}/checkout/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.detail === 'string' ? result.detail : 'No se pudo iniciar el checkout.');
      }
      setCheckout(result);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo conectar con el servidor de pagos.');
    } finally {
      setIsLoading(false);
    }
  }

  if (!items.length) {
    return (
      <section className="shop-page cart-page">
        <header className="shop-page-header">
          <p className="section-eyebrow">03 // TU PEDIDO</p>
          <h1>Carrito</h1>
        </header>
        <p className="shop-empty-state">Tu carrito está vacío.</p>
        <a className="store-primary-button" href="#productos">Explorar productos</a>
      </section>
    );
  }

  return (
    <section className="shop-page cart-page" aria-labelledby="cart-title">
      <header className="shop-page-header">
        <p className="section-eyebrow">03 // TU PEDIDO</p>
        <h1 id="cart-title">Carrito</h1>
        <p>Revisa las cantidades y continúa al checkout de prueba.</p>
      </header>
      <div className="cart-layout">
        <div className="cart-items">
          {items.map((item) => (
            <article className="cart-item" key={item.cartKey}>
              <img src={item.image} alt="" />
              <div className="cart-item-info">
                <h2>{item.name}</h2>
                <p>{copFormatter.format(item.price)} · precio de demostración</p>
                <div className="cart-item-controls">
                  <label>
                    <span className="sr-only">Cantidad de {item.name}</span>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={item.quantity}
                      onChange={(event) => onUpdateQuantity(item.cartKey, Number(event.target.value))}
                    />
                  </label>
                  <button type="button" className="cart-remove-button" onClick={() => onRemoveItem(item.cartKey)}>
                    Quitar
                  </button>
                </div>
              </div>
              <strong>{copFormatter.format(item.price * item.quantity)}</strong>
            </article>
          ))}
          <button className="cart-clear-button" type="button" onClick={onClearCart}>Vaciar carrito</button>
        </div>
        <aside className="cart-summary">
          <h2>Resumen</h2>
          <p><span>Subtotal de demostración</span><strong>{copFormatter.format(total)}</strong></p>
          <p className="cart-demo-note">El backend vuelve a calcular el valor usando el catálogo del servidor. Precios no vigentes.</p>
          <form onSubmit={startCheckout}>
            <label>
              <span>Correo para el pago</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <button type="submit" className="store-primary-button" disabled={isLoading}>
              {isLoading ? 'Preparando pago…' : 'Continuar a pago sandbox'}
            </button>
          </form>
          {error && <p className="form-message" role="alert">{error}</p>}
          {checkout && (
            <div className="wompi-checkout">
              <p>Prueba de pago sandbox · referencia {checkout.reference}</p>
              <WompiCheckoutButton checkout={checkout} />
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
