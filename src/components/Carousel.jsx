import { useEffect, useState } from 'react';
import photo01 from '../assets/game-worlds/world-01.svg';
import photo02 from '../assets/game-worlds/world-02.svg';
import photo03 from '../assets/game-worlds/world-03.svg';
import photo04 from '../assets/game-worlds/world-04.svg';
import photo05 from '../assets/game-worlds/world-05.svg';
import photo06 from '../assets/game-worlds/world-06.svg';
import photo07 from '../assets/game-worlds/world-07.svg';
import photo08 from '../assets/game-worlds/world-08.svg';
import photo09 from '../assets/game-worlds/world-09.svg';
import photo10 from '../assets/game-worlds/world-10.svg';

const worlds = [
  { src: photo01, title: 'Laguna del Éter', description: 'Un punto de extracción tranquilo entre montañas.', alt: 'Lago de montaña rodeado de bosque' },
  { src: photo02, title: 'Espejo de Cumbres', description: 'Las rutas de altura se abren junto al agua.', alt: 'Montañas reflejadas en un lago' },
  { src: photo03, title: 'Bosque de la Niebla', description: 'Un sendero oculto atraviesa la zona boscosa.', alt: 'Luz y vegetación en un bosque' },
  { src: photo04, title: 'Bastión Boreal', description: 'Picos helados dominan este territorio abierto.', alt: 'Cumbres de montañas elevadas' },
  { src: photo05, title: 'Valle del Ocaso', description: 'La última luz marca el inicio de la expedición.', alt: 'Luz cálida de atardecer sobre un paisaje' },
  { src: photo06, title: 'Ruta del Exilio', description: 'Una ruta de montaña conecta dos zonas remotas.', alt: 'Carretera que atraviesa un paisaje natural' },
  { src: photo07, title: 'Tierras Esmeralda', description: 'Colinas abiertas para explorar sin prisa.', alt: 'Colinas verdes bajo el cielo' },
  { src: photo08, title: 'Santuario Silente', description: 'Un refugio natural entre árboles gigantes.', alt: 'Árboles altos en un bosque' },
  { src: photo09, title: 'Frontera Abierta', description: 'Un horizonte amplio invita a descubrir más.', alt: 'Paisaje abierto con un camino' },
  { src: photo10, title: 'Ruinas del Dosel', description: 'La luz revela nuevas rutas entre las hojas.', alt: 'Luz natural entre árboles' },
];

export default function Carousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState(null);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const world = worlds[activeIndex];

  function showPhoto(index, slideDirection) {
    const nextIndex = (index + worlds.length) % worlds.length;
    if (nextIndex === activeIndex) {
      return;
    }

    setPreviousIndex(activeIndex);
    setDirection(slideDirection);
    setActiveIndex(nextIndex);
    setIsTransitioning(true);
  }

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      showPhoto(activeIndex + 1, 1);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [activeIndex]);

  return (
    <section className="game-hub" id="galeria" aria-label="Nexus Game Hub">
      <header className="hub-hero">
        <div className="hub-hero-copy">
          <p className="hub-eyebrow">
            <span className="status-pip" aria-hidden="true" />
            NEXUS // EXPLORACIÓN ABIERTA
          </p>
          <h1>Tu próxima aventura empieza aquí.</h1>
          <p className="hub-hero-description">
            Explora territorios, encuentra tu próximo escenario y prepárate para entrar al juego.
          </p>
          <div className="hub-hero-actions">
            <a className="hub-primary-action" href="#registro">
              Crear perfil <span aria-hidden="true">↗</span>
            </a>
            <a className="hub-secondary-action" href="#galeria">Explorar mundos</a>
          </div>
          <div className="hub-metrics" aria-label="Estado de los mundos">
            <span><strong>10</strong> escenarios</span>
            <span className="hub-metrics-divider" aria-hidden="true" />
            <span><span className="status-pip" aria-hidden="true" /> Rotación activa · 5 s</span>
          </div>
        </div>
        <div className="hub-orbit" aria-hidden="true">
          <div className="hub-orbit-ring">
            <span>NX</span>
          </div>
          <span className="hub-orbit-label">WORLD<br />SELECT</span>
          <span className="hub-orbit-code">SECTOR 01</span>
        </div>
      </header>

      <div className="worlds-section">
        <div className="worlds-heading">
          <div>
            <p className="section-eyebrow">01 // WORLD SELECT</p>
            <h2>Escenarios destacados</h2>
            <p>Un nuevo destino aparece en la rotación cada pocos segundos.</p>
          </div>
          <span className="worlds-status"><span className="status-pip" /> EN ROTACIÓN</span>
        </div>

        <figure className="photo-card" aria-live="polite">
          <div className="photo-stage">
            {isTransitioning && (
              <img
                className={`slide-out-to-${direction === 1 ? 'left' : 'right'}`}
                src={worlds[previousIndex].src}
                alt=""
                aria-hidden="true"
              />
            )}
            <img
              key={world.src}
              className={isTransitioning ? `slide-in-from-${direction === 1 ? 'right' : 'left'}` : ''}
              src={world.src}
              alt={world.alt}
              onAnimationEnd={() => setIsTransitioning(false)}
            />
            <div className="photo-hud" aria-hidden="true">
              <span>MAPA EN ROTACIÓN</span>
              <span>WORLD {String(activeIndex + 1).padStart(2, '0')}</span>
            </div>
          </div>
          <figcaption>
            <div>
              <p className="photo-kicker">ZONA DE EXPLORACIÓN</p>
              <h3>{world.title}</h3>
              <p>{world.description}</p>
            </div>
            <span className="photo-count">
              {String(activeIndex + 1).padStart(2, '0')} / {String(worlds.length).padStart(2, '0')}
            </span>
          </figcaption>
        </figure>

        <div className="carousel-controls">
          <button type="button" aria-label="Escenario anterior" onClick={() => showPhoto(activeIndex - 1, -1)}>
            <span aria-hidden="true">←</span> Anterior
          </button>
          <div className="photo-dots" aria-label="Seleccionar escenario">
            {worlds.map((item, index) => (
              <button
                key={item.src}
                className={index === activeIndex ? 'dot active' : 'dot'}
                type="button"
                aria-label={`Mostrar escenario ${index + 1}: ${item.title}`}
                aria-current={index === activeIndex ? 'true' : undefined}
                onClick={() => showPhoto(index, index > activeIndex ? 1 : -1)}
              />
            ))}
          </div>
          <button type="button" aria-label="Escenario siguiente" onClick={() => showPhoto(activeIndex + 1, 1)}>
            Siguiente <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  );
}
