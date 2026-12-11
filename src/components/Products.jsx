import { useMemo, useState } from 'react';
import { DEMO_STOCK, copFormatter, slugifyProductName } from '../constants/products.js';
import useVideojuegos from '../hooks/useVideojuegos.js';

export default function Products({ onAddToCart, shoppingEnabled = true }) {
  const { games, catalogError } = useVideojuegos();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todas');
  const categories = useMemo(
    () => [...new Set(games.flatMap((game) => game.genre.split('·').map((part) => part.trim())))].sort(),
    [games],
  );
  const filteredGames = games.filter((game) => (
    game.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    && (category === 'Todas' || game.genre.split('·').some((part) => part.trim() === category))
  ));

  return (
    <section className="shop-page" aria-labelledby="products-title">
      <header className="shop-page-header">
        <p className="section-eyebrow">01 // CATÁLOGO DAZA</p>
        <h1 id="products-title">Productos</h1>
        <p>Explora juegos para PS5, consulta sus detalles y agrégalos al carrito.</p>
        {catalogError && (
          <p className="form-message" role="status">
            No se pudo actualizar el catálogo del servidor. Se muestra la versión de respaldo.
          </p>
        )}
      </header>

      <div className="product-filters" aria-label="Buscar y filtrar productos">
        <label>
          <span>Buscar un juego</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Ej. Astro Bot"
          />
        </label>
        <label>
          <span>Categoría</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="Todas">Todas las categorías</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <p aria-live="polite">{filteredGames.length} productos</p>
      </div>

      <div className="product-grid">
        {filteredGames.map((game) => {
          const slug = slugifyProductName(game.name);
          return (
            <article className="product-card" key={game.id || slug}>
              <a className="product-card-image" href={`#producto/${game.id || slug}`}>
                <img src={game.image} alt="" loading="lazy" />
                <span>PS5</span>
              </a>
              <div className="product-card-content">
                <p className="product-card-category">{game.genre}</p>
                <h2><a href={`#producto/${game.id || slug}`}>{game.name}</a></h2>
                <p className="product-card-description">{game.description}</p>
                <p className="demo-stock">Disponibilidad de demostración: {DEMO_STOCK} unidades</p>
                <strong className="product-card-price">{copFormatter.format(game.storePrice)}</strong>
                <div className="product-card-actions">
                  <a className="store-secondary-button" href={`#producto/${game.id || slug}`}>Ver detalles</a>
                  {shoppingEnabled && (
                    <button type="button" className="store-primary-button" onClick={() => onAddToCart(game)}>
                      Agregar al carrito
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {filteredGames.length === 0 && <p className="shop-empty-state">No encontramos productos con esos filtros.</p>}
      <p className="shop-disclaimer">
        El inventario y los precios se muestran solo como datos de demostración. No representan existencias ni ofertas vigentes.
      </p>
    </section>
  );
}
