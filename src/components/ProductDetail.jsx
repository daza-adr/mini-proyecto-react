import { useState } from 'react';
import { DEMO_STOCK, copFormatter, slugifyProductName } from '../constants/products.js';
import useVideojuegos from '../hooks/useVideojuegos.js';

export default function ProductDetail({
  productKey,
  onAddToCart,
  shoppingEnabled = true,
}) {
  const { games, catalogError } = useVideojuegos();
  const [quantity, setQuantity] = useState(1);
  const game = games.find((item) => (
    String(item.id) === productKey
    || slugifyProductName(item.name) === productKey
  ));

  if (!game) {
    return (
      <section className="shop-page shop-empty-state">
        <h1>Producto no encontrado</h1>
        {catalogError && <p role="status">No se pudo consultar el catálogo actualizado.</p>}
        <a className="store-primary-button" href="#productos">Volver a productos</a>
      </section>
    );
  }

  return (
    <section className="shop-page product-detail-page" aria-labelledby="product-detail-title">
      <a className="shop-back-link" href="#productos">← Volver a productos</a>
      <article className="product-detail">
        <div className="product-detail-image">
          <img src={game.image} alt={`Imagen ilustrativa de ${game.name}`} />
        </div>
        <div className="product-detail-copy">
          <p className="section-eyebrow">DETALLE DEL PRODUCTO // PS5</p>
          <h1 id="product-detail-title">{game.name}</h1>
          <p className="product-detail-description">{game.description}</p>
          <strong className="product-detail-price">{copFormatter.format(game.storePrice)}</strong>
          <span className="demo-stock">Disponibilidad de demostración: {DEMO_STOCK} unidades</span>
          <dl className="product-specifications">
            <div><dt>Plataforma</dt><dd>{game.platformLabel || 'PS5'}</dd></div>
            <div><dt>Género</dt><dd>{game.genre}</dd></div>
            <div><dt>Año de lanzamiento</dt><dd>{game.year}</dd></div>
          </dl>
          {shoppingEnabled && (
            <>
              <label className="product-quantity">
                <span>Cantidad</span>
                <input
                  type="number"
                  min="1"
                  max={DEMO_STOCK}
                  value={quantity}
                  onChange={(event) => {
                    const nextValue = Number(event.target.value);
                    if (Number.isInteger(nextValue) && nextValue >= 1 && nextValue <= DEMO_STOCK) {
                      setQuantity(nextValue);
                    }
                  }}
                />
              </label>
              <button
                className="store-primary-button"
                type="button"
                onClick={() => onAddToCart(game, quantity)}
              >
                Agregar al carrito
              </button>
            </>
          )}
          <p className="shop-disclaimer">
            Precio e inventario de demostración, sujetos a confirmación. Esta maqueta no representa una oferta vigente.
          </p>
        </div>
      </article>
    </section>
  );
}
