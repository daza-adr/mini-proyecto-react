import { useEffect } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';
import { createWhatsAppLink } from '../constants/store.js';
import useCarousel from '../hooks/useCarousel.js';
import useVideojuegos from '../hooks/useVideojuegos.js';

const priceFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export default function Videojuegos({ shoppingEnabled = true }) {
  const { games, catalogError } = useVideojuegos();
  const {
    activeIndex,
    previousIndex,
    direction,
    isTransitioning,
    showItem,
    handleTransitionEnd,
  } = useCarousel(games);
  const game = games[activeIndex];
  const previousGame = previousIndex === null ? null : games[previousIndex];

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.target instanceof HTMLElement
        && (
          event.target.isContentEditable
          || event.target.closest('input, textarea, select, [contenteditable="true"]')
        )
      ) {
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showItem(activeIndex - 1, -1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showItem(activeIndex + 1, 1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, showItem]);

  if (!game) {
    return (
      <div className="store-page" id="inicio">
        <p role="status">No hay videojuegos disponibles en el catálogo.</p>
        {catalogError && <p className="form-message" role="alert">{catalogError}</p>}
      </div>
    );
  }

  const discount = Math.round((1 - game.storePrice / game.referencePrice) * 100);
  const purchaseLink = createWhatsAppLink(
    `Hola, DAZA GameStore. Quiero consultar disponibilidad de ${game.name} para PS5. Vi el precio de ejemplo de ${priceFormatter.format(game.storePrice)}.`,
  );

  return (
    <div className="store-page" id="inicio">
      {catalogError && (
        <p className="form-message" role="status">
          No se pudo actualizar el catálogo desde el servidor. Se muestra la última versión disponible.
        </p>
      )}
      <header className="store-heading">
        <div className="store-heading-content">
          <img className="brand-logo brand-logo-hero" src={brandLogo} alt="" />
          <div>
            <p className="store-eyebrow"><span className="status-pip" /> DAZA GAMESTORE · CATÁLOGO PS5</p>
            <h1>Juegos de PS5 a un precio más accesible.</h1>
            <p>Conoce cada título, compara precios de referencia y consulta disponibilidad por WhatsApp.</p>
          </div>
        </div>
        <a className="store-whatsapp-button store-heading-contact" href={purchaseLink} target="_blank" rel="noreferrer">
          Atención por WhatsApp <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="games-catalog" id="catalogo" aria-labelledby="games-title">
        <div className="games-heading">
          <div>
            <p className="section-eyebrow">01 // CATÁLOGO DAZA</p>
            <h2 id="games-title">Juegos disponibles para PS5</h2>
            <p>Exclusivos y multiplataforma para PS5: información y precios de tienda.</p>
          </div>
          <span className="games-count">
            {String(activeIndex + 1).padStart(2, '0')} / {String(games.length).padStart(2, '0')}
          </span>
        </div>

        <figure className="photo-card store-slide-card" aria-live="polite">
          <div className="photo-stage game-slide-stage">
            {isTransitioning && previousGame && (
              <img
                className={`slide-out-to-${direction === 1 ? 'left' : 'right'}`}
                src={previousGame.image}
                alt=""
                aria-hidden="true"
              />
            )}
            <img
              key={game.name}
              className={isTransitioning ? `slide-in-from-${direction === 1 ? 'right' : 'left'}` : ''}
              src={game.image}
              alt=""
              aria-hidden="true"
              onAnimationEnd={handleTransitionEnd}
            />
            <div className="photo-hud" aria-hidden="true">
              <span>IMAGEN ILUSTRATIVA</span>
              <span>PS5</span>
            </div>
          </div>
          <figcaption className="store-slide-caption">
            <div className="store-product-summary">
              <p className="photo-kicker">{game.genre}</p>
              <h3>{game.name}</h3>
              <span className={`ps5-exclusive-badge${game.isMultiplatform ? ' platform-multiplatform' : ''}`}>
                {game.platformLabel || 'EXCLUSIVO DE CONSOLA · PS5'}
              </span>
              <p className="store-product-description">{game.description}</p>
              {game.officialUrl && (
                <a className="game-official-link" href={game.officialUrl} target="_blank" rel="noreferrer">
                  Ver sitio oficial de Rockstar <span aria-hidden="true">↗</span>
                </a>
              )}
              <dl className="store-game-facts">
                <div>
                  <dt>Lanzamiento</dt>
                  <dd>{game.year}</dd>
                </div>
                <div>
                  <dt>Copias vendidas</dt>
                  <dd>{game.copies}</dd>
                  {game.salesAsOf && <span>{game.salesAsOf}</span>}
                </div>
              </dl>
            </div>
            <div className="store-offer">
              <p>Precio habitual de referencia</p>
              <del>{priceFormatter.format(game.referencePrice)}</del>
              <p className="store-price-label">Precio DAZA</p>
              <strong>{priceFormatter.format(game.storePrice)}</strong>
              <span className="store-discount">Ahorra {discount}%</span>
              <a className="store-whatsapp-button" href={purchaseLink} target="_blank" rel="noreferrer">
                Consultar por WhatsApp <span aria-hidden="true">↗</span>
              </a>
            </div>
          </figcaption>
        </figure>

        <div className="carousel-controls">
          <button
            type="button"
            aria-label="Juego anterior"
            aria-keyshortcuts="ArrowLeft"
            onClick={() => showItem(activeIndex - 1, -1)}
          >
            <span aria-hidden="true">←</span> Anterior
          </button>
          <div className="photo-dots" role="group" aria-label="Seleccionar juego">
            {games.map((item, index) => (
              <button
                key={item.name}
                className={index === activeIndex ? 'dot active' : 'dot'}
                type="button"
                aria-label={`Ver ${item.name}`}
                aria-current={index === activeIndex ? 'true' : undefined}
                onClick={() => showItem(index, index > activeIndex ? 1 : -1)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Juego siguiente"
            aria-keyshortcuts="ArrowRight"
            onClick={() => showItem(activeIndex + 1, 1)}
          >
            Siguiente <span aria-hidden="true">→</span>
          </button>
        </div>
        <p className="store-disclaimer">
          Los precios DAZA y de referencia son ejemplos editables para esta maqueta, no ofertas ni precios oficiales vigentes.
          Confirma el precio y la disponibilidad por WhatsApp antes de comprar. Las cifras de ventas corresponden a anuncios
          publicados en fechas distintas; “sin cifra pública incluida” indica que no se muestra un dato aquí.
        </p>
        <p className="games-image-note">
          Las imágenes de los juegos sin arte autorizado son ilustrativas.
        </p>
      </section>

      <section className="how-to-buy" id="como-comprar" aria-labelledby="how-to-buy-title">
        <p className="section-eyebrow">02 // ATENCIÓN PERSONALIZADA</p>
        <h2 id="how-to-buy-title">¿Cómo comprar?</h2>
        {shoppingEnabled ? (
          <div className="buy-steps">
            <article>
              <span>01</span>
              <h3>Explora productos</h3>
              <p>Busca juegos, filtra por categoría y consulta cada detalle.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Arma tu carrito</h3>
              <p>Selecciona los productos y las cantidades que quieres probar.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Prueba el checkout</h3>
              <p>El checkout solo simula el resultado del pago; no realiza cobros.</p>
            </article>
          </div>
        ) : (
          <p role="status">El carrito y el checkout están desactivados por el administrador. Puedes consultar el catálogo por WhatsApp.</p>
        )}
        <div className="info-hero-actions">
          {shoppingEnabled && <a className="store-whatsapp-button" href="#productos">Ir a productos</a>}
          <a
            className="store-whatsapp-button"
            href={createWhatsAppLink('Hola, DAZA GameStore. Quiero información sobre el catálogo de juegos PS5.')}
            target="_blank"
            rel="noreferrer"
          >
            Consultar por WhatsApp <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </div>
  );
}
