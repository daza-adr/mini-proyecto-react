import { createWhatsAppLink } from '../constants/store.js';

const services = [
  {
    number: '01',
    icon: '◈',
    name: 'Asesoría para elegir tu juego',
    description: 'Orientación de demostración para encontrar un título según tus géneros e intereses.',
    features: ['Recomendaciones por género', 'Información de plataforma', 'Atención personalizada'],
    conditions: 'Servicio de ejemplo. La atención, cobertura y disponibilidad deben confirmarse con DAZA GameStore.',
  },
  {
    number: '02',
    icon: '⌁',
    name: 'Acompañamiento de compra',
    description: 'Ayuda de demostración para resolver preguntas sobre el catálogo y el proceso de compra.',
    features: ['Consulta de productos', 'Información del proceso', 'Seguimiento de preguntas'],
    conditions: 'Servicio de ejemplo. No constituye una promesa de entrega, garantía ni soporte técnico.',
  },
  {
    number: '03',
    icon: '✳',
    name: 'Novedades y recomendaciones',
    description: 'Consulta de demostración para conocer novedades y posibles lanzamientos de videojuegos.',
    features: ['Novedades del catálogo', 'Sugerencias de títulos', 'Consultas por WhatsApp'],
    conditions: 'Servicio de ejemplo y sin precio publicado. Contenido y condiciones deben confirmarse antes de contratar.',
  },
];

export default function Services() {
  return (
    <section className="shop-page" aria-labelledby="services-title">
      <header className="shop-page-header">
        <p className="section-eyebrow">02 // ATENCIÓN DAZA</p>
        <h1 id="services-title">Servicios</h1>
        <p>Conoce las opciones de atención de DAZA GameStore y consulta cada una con nuestro equipo.</p>
        <span className="demo-service-notice">Servicios de demostración · condiciones y precios por confirmar</span>
      </header>

      <div className="service-grid">
        {services.map((service) => (
          <article className="service-card" key={service.number}>
            <span className="service-icon" aria-hidden="true">{service.icon}</span>
            <p className="section-eyebrow">SERVICIO {service.number}</p>
            <h2>{service.name}</h2>
            <p>{service.description}</p>
            <h3>Características</h3>
            <ul>{service.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <details className="service-details">
              <summary>Consultar condiciones y detalles</summary>
              <p>{service.conditions}</p>
              <p>Precio: no publicado; consulta las condiciones antes de contratar.</p>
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
