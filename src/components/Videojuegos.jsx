import { useEffect, useState } from 'react';
import brandLogo from '../assets/daza-gamestore-logo.png';
import photo06 from '../assets/game-worlds/world-06.svg';
import photo07 from '../assets/game-worlds/world-07.svg';
import astroBotImage from '../assets/game-worlds/astro-bot.jpg';
import demonsSoulsImage from '../assets/game-worlds/demons-souls.jpg';
import gta6Image from '../assets/game-worlds/gta-vi.jpg';
import ratchetImage from '../assets/game-worlds/ratchet-rift-apart.png';
import returnalImage from '../assets/game-worlds/returnal.png';
import riseOfTheRoninImage from '../assets/game-worlds/rise-of-the-ronin.jpg';
import stellarBladeImage from '../assets/game-worlds/stellar-blade.jpg';
import spiderMan2Image from '../assets/game-worlds/spiderman-2.jpg';
import { createWhatsAppLink } from '../constants/store.js';

const games = [
  {
    name: 'Astro Bot',
    genre: 'Plataformas · Aventura',
    year: 2024,
    copies: 'Sin cifra pública incluida',
    description: 'Acompaña a Astro en una aventura de plataformas por mundos llenos de secretos.',
    image: astroBotImage,
    referencePrice: 299900,
    storePrice: 229900,
  },
  {
    name: "Demon's Souls",
    genre: 'Acción · RPG',
    year: 2020,
    copies: 'Sin cifra pública incluida',
    description: 'Un desafiante remake de acción y rol ambientado en el reino de Boletaria.',
    image: demonsSoulsImage,
    referencePrice: 299900,
    storePrice: 219900,
  },
  {
    name: 'Ratchet & Clank: Rift Apart',
    genre: 'Acción · Plataformas',
    year: 2021,
    copies: 'Más de 1,1 millones',
    salesAsOf: 'Cifra reportada en 2021',
    description: 'Ratchet y Clank viajan entre dimensiones en una aventura de acción y plataformas.',
    image: ratchetImage,
    referencePrice: 279900,
    storePrice: 199900,
  },
  {
    name: 'Returnal',
    genre: 'Acción · Ciencia ficción',
    year: 2021,
    copies: 'Sin cifra pública incluida',
    description: 'Una astronauta queda atrapada en un planeta cambiante y revive un ciclo de supervivencia.',
    image: returnalImage,
    referencePrice: 279900,
    storePrice: 189900,
  },
  {
    name: "Marvel's Spider-Man 2",
    genre: 'Acción · Aventura',
    year: 2023,
    copies: 'Más de 11 millones',
    salesAsOf: 'Cifra reportada en 2024',
    description: 'Peter Parker y Miles Morales protegen Nueva York frente a nuevas amenazas.',
    image: spiderMan2Image,
    referencePrice: 299900,
    storePrice: 239900,
  },
  {
    name: 'Stellar Blade',
    genre: 'Acción · Ciencia ficción',
    year: 2024,
    copies: 'Más de 3 millones',
    salesAsOf: 'Cifra reportada en 2025',
    description: 'Eve lucha por recuperar la Tierra en una aventura de acción de ciencia ficción.',
    image: stellarBladeImage,
    referencePrice: 299900,
    storePrice: 229900,
  },
  {
    name: 'Rise of the Ronin',
    genre: 'Acción · RPG',
    year: 2024,
    copies: 'Sin cifra pública incluida',
    description: 'Un RPG de acción ambientado en Japón durante los últimos años del periodo Edo.',
    image: riseOfTheRoninImage,
    referencePrice: 299900,
    storePrice: 219900,
  },
  {
    name: 'Grand Theft Auto VI (GTA 6)',
    genre: 'Acción · Mundo abierto',
    year: 2026,
    copies: 'Sin cifra pública incluida',
    description: 'Jason y Lucia se abren camino en Leonida, un estado de mundo abierto inspirado en Florida.',
    image: gta6Image,
    referencePrice: 399900,
    storePrice: 349900,
    platformLabel: 'PS5 · También disponible en Xbox Series X|S',
    isMultiplatform: true,
    officialUrl: 'https://www.rockstargames.com/VI',
  },
];

const priceFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export default function Videojuegos() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState(null);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const game = games[activeIndex];

  function showGame(index, slideDirection) {
    const nextIndex = (index + games.length) % games.length;
    if (nextIndex === activeIndex) return;

    setPreviousIndex(activeIndex);
    setDirection(slideDirection);
    setActiveIndex(nextIndex);
    setIsTransitioning(true);
  }

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      showGame(activeIndex + 1, 1);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [activeIndex]);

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
        showGame(activeIndex - 1, -1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showGame(activeIndex + 1, 1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex]);

  const discount = Math.round((1 - game.storePrice / game.referencePrice) * 100);
  const purchaseLink = createWhatsAppLink(
    `Hola, DAZA GameStore. Quiero consultar disponibilidad de ${game.name} para PS5. Vi el precio de ejemplo de ${priceFormatter.format(game.storePrice)}.`,
  );

  return (
    <div className="store-page" id="inicio">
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
            {isTransitioning && (
              <img
                className={`slide-out-to-${direction === 1 ? 'left' : 'right'}`}
                src={games[previousIndex].image}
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
              onAnimationEnd={() => setIsTransitioning(false)}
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
            onClick={() => showGame(activeIndex - 1, -1)}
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
                onClick={() => showGame(index, index > activeIndex ? 1 : -1)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Juego siguiente"
            aria-keyshortcuts="ArrowRight"
            onClick={() => showGame(activeIndex + 1, 1)}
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
        <div className="buy-steps">
          <article>
            <span>01</span>
            <h3>Elige tu juego</h3>
            <p>Revisa la información y el precio de ejemplo en el catálogo.</p>
          </article>
          <article>
            <span>02</span>
            <h3>Escríbenos</h3>
            <p>Consulta disponibilidad y precio final directamente por WhatsApp.</p>
          </article>
          <article>
            <span>03</span>
            <h3>Confirma tu pedido</h3>
            <p>El equipo te indicará la forma de pago y entrega antes de confirmar.</p>
          </article>
        </div>
        <a
          className="store-whatsapp-button"
          href={createWhatsAppLink('Hola, DAZA GameStore. Quiero información sobre el catálogo de juegos PS5.')}
          target="_blank"
          rel="noreferrer"
        >
          Hablar con DAZA GameStore <span aria-hidden="true">↗</span>
        </a>
      </section>
    </div>
  );
}
