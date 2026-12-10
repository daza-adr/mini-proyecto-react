import { useEffect, useState } from 'react';
import { createWhatsAppLink } from '../constants/store.js';
import { apiUrl } from '../hooks/useVideojuegos.js';

const fallbackServices = [
  {
    id: '01',
    number: '01',
    icon: '◈',
    name: 'Asesoría para elegir tu juego',
    description: 'Orientación de demostración para encontrar un título según tus géneros e intereses.',
    features: ['Recomendaciones por género', 'Información de plataforma', 'Atención personalizada'],
    conditions: 'Servicio de ejemplo. La atención, cobertura y disponibilidad deben confirmarse con DAZA GameStore.',
    priceCentavos: null,
  },
  {
    id: '02',
    number: '02',
    icon: '⌁',
    name: 'Acompañamiento de compra',
    description: 'Ayuda de demostración para resolver preguntas sobre el catálogo y el proceso de compra.',
    features: ['Consulta de productos', 'Información del proceso', 'Seguimiento de preguntas'],
    conditions: 'Servicio de ejemplo. No constituye una promesa de entrega, garantía ni soporte técnico.',
    priceCentavos: null,
  },
  {
    id: '03',
    number: '03',
    icon: '✳',
    name: 'Novedades y recomendaciones',
    description: 'Consulta de demostración para conocer novedades y posibles lanzamientos de videojuegos.',
    features: ['Novedades del catálogo', 'Sugerencias de títulos', 'Consultas por WhatsApp'],
    conditions: 'Servicio de ejemplo y sin precio publicado. Contenido y condiciones deben confirmarse antes de contratar.',
    priceCentavos: null,
  },
];

function formatPrice(priceCentavos) {
  if (priceCentavos === null || priceCentavos === undefined) return 'Precio no publicado';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(priceCentavos / 100);
}

export default function Services() {
  const [services, setServices] = useState(fallbackServices);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    fetch(`${apiUrl}/servicios`)
      .then(async (response) => {
        let result;
        try {
          result = await response.json();
        } catch {
          throw new Error('El servidor devolvió una respuesta no válida.');
        }
        if (!response.ok) {
          throw new Error(typeof result.detail === 'string'
            ? result.detail
            : 'No se pudieron cargar los servicios.');
        }
        if (!Array.isArray(result)) {
          throw new Error('El servidor devolvió los servicios con un formato no válido.');
        }
        return result;
      })
      .then((result) => {
        if (!isCurrent) return;
        setServices(result.map((service, index) => ({
          id: service.id,
          number: String(index + 1).padStart(2, '0'),
          icon: service.icono,
          name: service.nombre,
          description: service.descripcion,
          features: service.caracteristicas,
          conditions: service.condiciones,
          priceCentavos: service.precio_centavos,
        })));
        setLoadError('');
      })
      .catch((error) => {
        if (isCurrent) setLoadError(error.message);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <section className="shop-page" aria-labelledby="services-title">
      <header className="shop-page-header">
        <p className="section-eyebrow">02 // ATENCIÓN DAZA</p>
        <h1 id="services-title">Servicios</h1>
        <p>Conoce las opciones de atención de DAZA GameStore y consulta cada una con nuestro equipo.</p>
        <span className="demo-service-notice">Servicios de demostración · condiciones y precios por confirmar</span>
      </header>

      {loadError && (
        <p className="demo-service-notice" role="status">
          No se pudo actualizar el catálogo de servicios ({loadError}). Mostrando los datos de demostración.
        </p>
      )}
      <div className="service-grid">
        {services.map((service) => (
          <article className="service-card" key={service.id}>
            <span className="service-icon" aria-hidden="true">{service.icon}</span>
            <p className="section-eyebrow">SERVICIO {service.number}</p>
            <h2>{service.name}</h2>
            <p>{service.description}</p>
            <h3>Características</h3>
            <ul>{service.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <details className="service-details">
              <summary>Consultar condiciones y detalles</summary>
              <p>{service.conditions}</p>
              <p>{formatPrice(service.priceCentavos)}; consulta las condiciones antes de contratar.</p>
            </details>
            <a
              className="store-primary-button"
              href={createWhatsAppLink(`Hola, DAZA GameStore. Quiero consultar el servicio de demostración: ${service.name}.`)}
              target="_blank"
              rel="noreferrer"
            >
              Consultar servicio <span aria-hidden="true">↗</span>
            </a>
          </article>
        ))}
      </div>
      <p className="shop-disclaimer">
        Los servicios mostrados son ejemplos académicos. No se anuncian como servicios comerciales vigentes ni se asignan precios reales.
      </p>
    </section>
  );
}
