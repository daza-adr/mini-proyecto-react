import { useEffect, useState } from 'react';
import photo01 from '../assets/images/photo-01.jpg';
import photo02 from '../assets/images/photo-02.jpg';
import photo03 from '../assets/images/photo-03.jpg';
import photo04 from '../assets/images/photo-04.jpg';
import photo05 from '../assets/images/photo-05.jpg';
import photo06 from '../assets/images/photo-06.jpg';
import photo07 from '../assets/images/photo-07.jpg';
import photo08 from '../assets/images/photo-08.jpg';
import photo09 from '../assets/images/photo-09.jpg';
import photo10 from '../assets/images/photo-10.jpg';

const photos = [
  { src: photo01, title: 'Lago entre montañas', description: 'Un lago tranquilo rodeado de montañas verdes.', alt: 'Lago de montaña rodeado de bosque' },
  { src: photo02, title: 'Reflejo de las montañas', description: 'Las cumbres se reflejan sobre el agua al atardecer.', alt: 'Montañas reflejadas en un lago' },
  { src: photo03, title: 'Camino en el bosque', description: 'Un sendero natural se abre paso entre los árboles.', alt: 'Luz y vegetación en un bosque' },
  { src: photo04, title: 'Cumbres nevadas', description: 'Picos altos bajo un cielo despejado.', alt: 'Cumbres de montañas elevadas' },
  { src: photo05, title: 'Atardecer dorado', description: 'La última luz del día pinta el horizonte.', alt: 'Luz cálida de atardecer sobre un paisaje' },
  { src: photo06, title: 'Ruta panorámica', description: 'Una carretera serpentea entre paisajes abiertos.', alt: 'Carretera que atraviesa un paisaje natural' },
  { src: photo07, title: 'Colinas verdes', description: 'Colinas suaves cubiertas de vegetación.', alt: 'Colinas verdes bajo el cielo' },
  { src: photo08, title: 'Bosque sereno', description: 'Árboles altos crean un refugio silencioso.', alt: 'Árboles altos en un bosque' },
  { src: photo09, title: 'Horizonte abierto', description: 'Un paisaje amplio invita a seguir el camino.', alt: 'Paisaje abierto con un camino' },
  { src: photo10, title: 'Entre los árboles', description: 'La luz se filtra entre las hojas del bosque.', alt: 'Luz natural entre árboles' },
];

export default function Carousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState(null);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const photo = photos[activeIndex];

  function showPhoto(index, slideDirection) {
    const nextIndex = (index + photos.length) % photos.length;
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
    <section className="carousel" id="galeria" aria-label="Carrusel de fotos">
      <h1>Galería de paisajes</h1>
      <figure className="photo-card" aria-live="polite">
        <div className="photo-stage">
          {isTransitioning && (
            <img
              className={`slide-out-to-${direction === 1 ? 'left' : 'right'}`}
              src={photos[previousIndex].src}
              alt=""
              aria-hidden="true"
            />
          )}
          <img
            key={photo.src}
            className={isTransitioning ? `slide-in-from-${direction === 1 ? 'right' : 'left'}` : ''}
            src={photo.src}
            alt={photo.alt}
            onAnimationEnd={() => setIsTransitioning(false)}
          />
        </div>
        <figcaption>
          <div>
            <h2>{photo.title}</h2>
            <p>{photo.description}</p>
          </div>
          <span className="photo-count">
            {String(activeIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
          </span>
        </figcaption>
      </figure>

      <div className="carousel-controls">
        <button type="button" aria-label="Foto anterior" onClick={() => showPhoto(activeIndex - 1, -1)}>
          ← Anterior
        </button>
        <div className="photo-dots" aria-label="Seleccionar foto">
          {photos.map((item, index) => (
            <button
              key={item.src}
              className={index === activeIndex ? 'dot active' : 'dot'}
              type="button"
              aria-label={`Mostrar foto ${index + 1}: ${item.title}`}
              aria-current={index === activeIndex ? 'true' : undefined}
              onClick={() => showPhoto(index, index > activeIndex ? 1 : -1)}
            />
          ))}
        </div>
        <button type="button" aria-label="Foto siguiente" onClick={() => showPhoto(activeIndex + 1, 1)}>
          Siguiente →
        </button>
      </div>
    </section>
  );
}
