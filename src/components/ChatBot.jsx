import { useEffect, useRef, useState } from 'react';
import { copFormatter } from '../constants/products.js';
import useVideojuegos, { apiUrl } from '../hooks/useVideojuegos.js';
import {
  createWhatsAppLink,
  STORE_LOCATION_URL,
  STORE_NAME,
  WHATSAPP_PHONE,
} from '../constants/store.js';

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  text: `¡Hola! Soy el asistente virtual de ${STORE_NAME}. Puedo ayudarte con el catálogo, compras, servicios y consultas generales de tus pedidos.`,
};

const quickQuestions = [
  '¿Qué juegos tienen?',
  '¿Cómo hago una compra?',
  '¿Qué medios de pago usan?',
  '¿Cuál es el estado de mi pedido?',
];

const orderStatusLabels = {
  PENDING: 'pendiente',
  PROCESSING: 'en preparación',
  SHIPPED: 'enviado',
  DELIVERED: 'entregado',
  CANCELLED: 'cancelado',
};

const paymentStatusLabels = {
  PENDING: 'pendiente',
  APPROVED: 'aprobado',
  DECLINED: 'rechazado',
  VOIDED: 'cancelado',
  ERROR: 'con error',
};

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-CO')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function makeAnswer(text, linkLabel, href) {
  return { text, linkLabel, href };
}

function productAnswer(question, games, catalogError) {
  const normalizedQuestion = normalizeText(question);
  const words = normalizedQuestion.split(' ').filter((word) => word.length > 2);
  const matches = games
    .map((game) => {
      const normalizedName = normalizeText(game.name);
      const score = words.reduce(
        (total, word) => total + (normalizedName.includes(word) ? 1 : 0),
        0,
      );
      return { game, score, exactMatch: normalizedQuestion.includes(normalizedName) };
    })
    .filter(({ score, exactMatch }) => score > 0 || exactMatch)
    .sort((first, second) => (
      Number(second.exactMatch) - Number(first.exactMatch) || second.score - first.score
    ));

  const isBroadCatalogQuestion = /\b(que|cuales|catalogo|juegos|productos|disponibles)\b/.test(normalizedQuestion);
  const selectedGames = matches.length > 0
    ? matches.slice(0, 3).map(({ game }) => game)
    : isBroadCatalogQuestion
      ? games.slice(0, 5)
      : [];

  if (selectedGames.length === 0) {
    return makeAnswer(
      `No encontré ese título ${catalogError ? 'en el catálogo de referencia' : 'en el catálogo disponible'}. Revisa los productos publicados o dime el nombre de otro juego. Los precios e inventario son demostrativos.`,
      'Ver catálogo',
      '#productos',
    );
  }

  const wantsDetails = /\b(caracteristicas|descripcion|genero|plataforma|de que trata)\b/.test(normalizedQuestion);
  const productLines = selectedGames.map((game) => {
    const summary = `• ${game.name} — ${copFormatter.format(game.storePrice)} · ${game.genre} · ${game.platformLabel || 'PS5'}${game.year ? ` · lanzamiento ${game.year}` : ''}`;
    return wantsDetails || matches.length > 0
      ? `${summary}\n  ${game.description}`
      : summary;
  });
  const moreCount = isBroadCatalogQuestion && matches.length === 0
    ? Math.max(0, games.length - selectedGames.length)
    : 0;
  const moreNote = moreCount ? `\nY ${moreCount} títulos más en el catálogo.` : '';

  const catalogNote = catalogError
    ? 'No pude actualizar el catálogo del servidor; estos datos de referencia no confirman disponibilidad ni precio vigente.'
    : 'La disponibilidad y los precios son de demostración; confírmalos antes de comprar.';
  return makeAnswer(
    `${productLines.join('\n')}${moreNote}\n${catalogNote}`,
    'Explorar productos',
    '#productos',
  );
}

async function orderAnswer(userSession, question, onSessionExpired) {
  if (!userSession?.access_token) {
    return makeAnswer(
      'Para proteger tu información, solo puedo consultar pedidos de una cuenta autenticada. Inicia sesión y luego abre “Mis pedidos”.',
      'Iniciar sesión',
      '#login',
    );
  }

  let response;
  try {
    response = await fetch(`${apiUrl}/usuarios/me/pedidos`, {
      headers: { Authorization: `Bearer ${userSession.access_token}` },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No pude conectar con el servidor para consultar tus pedidos. Inténtalo nuevamente.');
    }
    throw error;
  }
  const result = await response.json();
  if (response.status === 401) {
    onSessionExpired?.();
    return makeAnswer(
      'Tu sesión venció. Inicia sesión nuevamente para consultar tus pedidos.',
      'Iniciar sesión',
      '#login',
    );
  }
  if (!response.ok) {
    throw new Error(typeof result.detail === 'string'
      ? result.detail
      : 'No pude consultar tus pedidos en este momento.');
  }
  if (result.length === 0) {
    return makeAnswer(
      'No encuentro pedidos asociados a tu cuenta todavía. Cuando realices una compra, podrás consultar aquí el estado del pedido y del pago.',
      'Ver productos',
      '#productos',
    );
  }

  const normalizedQuestion = normalizeText(question);
  const requestedOrder = result.find((order) => (
    normalizedQuestion.includes(normalizeText(order.referencia))
  ));
  if (requestedOrder) {
    return makeAnswer(
      `Pedido ${requestedOrder.referencia}: ${orderStatusLabels[requestedOrder.estado_pedido] || requestedOrder.estado_pedido}. Pago: ${paymentStatusLabels[requestedOrder.estado_pago] || requestedOrder.estado_pago}. Total: ${copFormatter.format(requestedOrder.monto_centavos / 100)}.`,
      'Abrir mis pedidos',
      '#mis-pedidos',
    );
  }

  const recentOrders = result.slice(0, 3).map((order) => (
    `• ${order.referencia}: pedido ${orderStatusLabels[order.estado_pedido] || order.estado_pedido}; pago ${paymentStatusLabels[order.estado_pago] || order.estado_pago}; ${copFormatter.format(order.monto_centavos / 100)}`
  ));
  return makeAnswer(
    `Estos son tus pedidos recientes:\n${recentOrders.join('\n')}`,
    'Ver historial completo',
    '#mis-pedidos',
  );
}

async function answerQuestion(question, {
  games,
  catalogError,
  userSession,
  onSessionExpired,
}) {
  const text = normalizeText(question);

  if (/\b(estado (de(l)? )?(mi|mis )?(pedido|pedidos|orden|ordenes)|mis pedidos|seguimiento|rastrear pedido|numero de pedido|pedido [a-z0-9]{8,})\b/.test(text)) {
    return orderAnswer(userSession, question, onSessionExpired);
  }
  if (/\b(servicio|servicios|asesoria|recomendacion|acompanamiento)\b/.test(text)) {
    return makeAnswer(
      'Servicios informativos de demostración:\n• Asesoría para elegir un juego: recomendaciones por género y datos de plataforma.\n• Acompañamiento de compra: consultas sobre productos y el proceso de compra.\n• Novedades y recomendaciones: información del catálogo y sugerencias de títulos.\nNo hay tarifas ni condiciones comerciales vigentes publicadas; confirma los detalles con el equipo.',
      'Consultar servicios',
      '#servicios',
    );
  }
  if (/\b(pago|pagar|pagos|wompi|tarjeta|metodo de pago)\b/.test(text)) {
    return makeAnswer(
      'El checkout está integrado con Wompi en modo Sandbox para simular pagos. No se realiza un cobro real; las opciones de prueba disponibles aparecen en el proceso de pago.',
      'Cómo comprar',
      '#como-comprar',
    );
  }
  if (/\b(horario|horarios|abren|abierto|cierran|atencion)\b/.test(text)) {
    return makeAnswer(
      'No tengo un horario de atención publicado para confirmarte. Escríbenos por WhatsApp para consultar disponibilidad.',
      'Preguntar por WhatsApp',
      createWhatsAppLink('Hola, DAZA GameStore. ¿Me comparten su horario de atención?'),
    );
  }
  if (/\b(ubicacion|direccion|donde estan|donde queda|localizacion|sede)\b/.test(text)) {
    return makeAnswer(
      'La web muestra un punto de ubicación de referencia en el mapa, pero no publica una dirección postal confirmada. Verifica con el equipo antes de desplazarte.',
      'Ver mapa de referencia',
      STORE_LOCATION_URL,
    );
  }
  if (/\b(contacto|contactar|whatsapp|telefono|llamar)\b/.test(text)) {
    return makeAnswer(
      `Puedes contactar a ${STORE_NAME} por WhatsApp al +${WHATSAPP_PHONE}.`,
      'Abrir WhatsApp',
      createWhatsAppLink('Hola, DAZA GameStore. Tengo una consulta.'),
    );
  }
  if (/\b(comprar|compra|checkout|carrito|proceso de compra|como hago una compra)\b/.test(text)) {
    return makeAnswer(
      'Explora el catálogo, agrega los productos al carrito e inicia sesión para continuar. En el checkout confirma tus datos y el total; después puedes probar el pago en Wompi Sandbox. Luego consulta el pedido en “Mis pedidos”. Los pagos son de demostración.',
      'Ir al catálogo',
      '#productos',
    );
  }
  if (/\b(quienes son|empresa|tienda|daza|informacion general|sobre ustedes)\b/.test(text)) {
    return makeAnswer(
      `${STORE_NAME} presenta un catálogo de videojuegos para PS5, detalles de productos y servicios informativos. La disponibilidad, los precios y las condiciones comerciales deben confirmarse directamente con el equipo.`,
      'Conocer la tienda',
      '#quienes-somos',
    );
  }
  if (/\b(producto|productos|juego|juegos|catalogo|precio|precios|cuesta|vale|disponible|disponibilidad|tienen|venden|caracteristicas|descripcion|genero|plataforma)\b/.test(text)) {
    return productAnswer(question, games, catalogError);
  }

  return makeAnswer(
    'No entendí bien tu consulta. Puedo ayudarte con productos, precios de demostración, servicios, pagos, compras, contacto o el estado de tus pedidos.',
    'Consultar por WhatsApp',
    createWhatsAppLink(`Hola, DAZA GameStore. Necesito ayuda con: ${question}`),
  );
}

export default function ChatBot({ userSession, onLogout }) {
  const { games, catalogError } = useVideojuegos();
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([welcomeMessage]);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => () => {
    requestIdRef.current += 1;
  }, []);

  async function sendQuestion(value) {
    const trimmedQuestion = value.trim();
    if (!trimmedQuestion || isTyping) return;

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setQuestion('');
    setMessages((current) => [
      ...current,
      { id: `user-${requestId}`, role: 'user', text: trimmedQuestion },
    ]);
    setIsTyping(true);

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      const answer = await answerQuestion(trimmedQuestion, {
        games,
        catalogError,
        userSession,
        onSessionExpired: onLogout,
      });
      if (requestId !== requestIdRef.current) return;
      setMessages((current) => [
        ...current,
        { id: `assistant-${requestId}`, role: 'assistant', ...answer },
      ]);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${requestId}`,
          role: 'assistant',
          text: error.message || 'No pude procesar tu consulta. Inténtalo nuevamente.',
        },
      ]);
    } finally {
      if (requestId === requestIdRef.current) setIsTyping(false);
    }
  }

  function resetConversation() {
    requestIdRef.current += 1;
    setMessages([welcomeMessage]);
    setQuestion('');
    setIsTyping(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendQuestion(question);
  }

  return (
    <div className="chatbot-widget">
      {isOpen && (
        <section
          className="chatbot-panel"
          id="virtual-assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="chatbot-title"
        >
          <header className="chatbot-header">
            <div className="chatbot-avatar" aria-hidden="true">D</div>
            <div className="chatbot-heading">
              <h2 id="chatbot-title">Asistente DAZA</h2>
              <p>Atención virtual · respuestas automáticas</p>
            </div>
            <button
              className="chatbot-icon-button"
              type="button"
              onClick={resetConversation}
              aria-label="Reiniciar conversación"
              title="Reiniciar conversación"
            >
              ↻
            </button>
            <button
              className="chatbot-icon-button"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar chat"
              title="Cerrar chat"
            >
              ×
            </button>
          </header>

          <div className="chatbot-messages" role="log" aria-label="Conversación" aria-live="polite">
            {messages.map((message) => (
              <article
                className={`chatbot-message chatbot-message-${message.role}`}
                key={message.id}
              >
                <p>{message.text}</p>
                {message.href && (
                  <a
                    className="chatbot-message-link"
                    href={message.href}
                    target={message.href.startsWith('https://') ? '_blank' : undefined}
                    rel={message.href.startsWith('https://') ? 'noreferrer' : undefined}
                  >
                    {message.linkLabel}
                  </a>
                )}
              </article>
            ))}
            {messages.length === 1 && !isTyping && (
              <div className="chatbot-quick-questions" aria-label="Preguntas frecuentes">
                {quickQuestions.map((item) => (
                  <button type="button" key={item} onClick={() => sendQuestion(item)}>
                    {item}
                  </button>
                ))}
              </div>
            )}
            {isTyping && (
              <div className="chatbot-typing" role="status" aria-label="El asistente está escribiendo">
                <span />
                <span />
                <span />
                <small>Escribiendo</small>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chatbot-composer" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="chatbot-question">Escribe tu pregunta</label>
            <input
              id="chatbot-question"
              ref={inputRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Escribe tu pregunta…"
              maxLength={500}
              disabled={isTyping}
            />
            <button type="submit" disabled={!question.trim() || isTyping} aria-label="Enviar mensaje">
              Enviar
            </button>
          </form>
          <p className="chatbot-disclaimer">Asistente automático. Verifica precios y disponibilidad con el equipo.</p>
        </section>
      )}

      <button
        className={`chatbot-toggle${isOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Cerrar asistente virtual' : 'Abrir asistente virtual'}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'virtual-assistant-panel' : undefined}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? (
          <span aria-hidden="true">×</span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H11l-4.75 4v-4h-.5A2.75 2.75 0 0 1 3 13.25v-7.5A2.75 2.75 0 0 1 4 5.75Zm2.75-.25a.75.75 0 0 0-.75.75v6.5c0 .41.34.75.75.75H8.5v2.21L11.12 13.5h6.13a.75.75 0 0 0 .75-.75v-6.5a.75.75 0 0 0-.75-.75H6.75Z" />
            <circle cx="8" cy="9.5" r="1" />
            <circle cx="12" cy="9.5" r="1" />
            <circle cx="16" cy="9.5" r="1" />
          </svg>
        )}
      </button>
    </div>
  );
}
