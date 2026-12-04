import { STORE_NAME, WHATSAPP_LINK } from '../constants/store.js';

export default function QuienesSomos() {
  return (
    <section
      className="mx-auto w-full max-w-5xl px-4 py-10 md:px-8 md:py-14"
      id="quienes-somos"
      aria-labelledby="about-title"
    >
      <div className="rounded-2xl border border-[var(--border)] bg-[radial-gradient(ellipse_at_85%_10%,_rgb(130_89_201_/_22%),_transparent_40%),_var(--surface)] p-6 shadow-[0_22px_70px_rgb(0_0_0_/_24%)] md:p-12">
        <p className="section-eyebrow">DAZA GAMESTORE // SOBRE NOSOTROS</p>
        <h1 className="mt-4 text-4xl font-black tracking-tight text-[var(--text)] md:text-6xl" id="about-title">
          Quiénes somos
        </h1>
        <p className="mt-6 max-w-3xl text-base leading-7 text-[var(--text-muted)] md:text-lg">
          En {STORE_NAME} compartimos un catálogo de videojuegos para PS5 para ayudarte a
          descubrir tu próxima aventura. Queremos que encuentres la información que necesitas
          y puedas consultar directamente antes de elegir.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-5 md:p-6">
            <h2 className="text-lg font-bold text-[var(--text)]">Un catálogo para explorar</h2>
            <p className="mt-2 leading-6 text-[var(--text-muted)]">
              Reunimos títulos, detalles y precios de referencia en un solo lugar. La
              disponibilidad y los precios pueden cambiar, así que te recomendamos confirmarlos.
            </p>
          </article>
          <article className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-5 md:p-6">
            <h2 className="text-lg font-bold text-[var(--text)]">Atención directa</h2>
            <p className="mt-2 leading-6 text-[var(--text-muted)]">
              Si tienes un juego en mente o quieres consultar un detalle, escríbenos por WhatsApp
              antes de realizar tu compra.
            </p>
          </article>
        </div>

        <a
          className="mt-8 inline-flex min-h-11 items-center rounded-lg border border-[var(--accent-hover)] bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--text)] transition hover:bg-[var(--accent-hover)]"
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noreferrer"
        >
          Contáctanos por WhatsApp <span className="ml-2" aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}
