import { copFormatter } from '../constants/products.js';

export default function Cart({ items, onUpdateQuantity, onRemoveItem, onClearCart }) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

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
        <p>Revisa los productos y cantidades antes de continuar al checkout.</p>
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
          <h2>Resumen del carrito</h2>
          <p><span>Subtotal de demostración</span><strong>{copFormatter.format(subtotal)}</strong></p>
          <p className="cart-demo-note">Los datos del pedido y el total final se revisan en la página de checkout.</p>
          <a className="store-primary-button" href="#checkout">Continuar al checkout</a>
        </aside>
      </div>
    </section>
  );
}
