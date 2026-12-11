import { useEffect, useRef, useState } from 'react';
import { apiUrl } from '../hooks/useVideojuegos.js';
import { STORE_NAME } from '../constants/store.js';

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  text: `¡Hola! Soy el asistente virtual de ${STORE_NAME}. Puedo ayudarte con el catálogo, compras, servicios y consultas generales de tus pedidos.`,
};

async function readJson(response, errorMessage) {
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(errorMessage);
  }
  if (!response.ok) {
    throw new Error(typeof result.detail === 'string' ? result.detail : errorMessage);
  }
  return result;
}

function isSafeActionUrl(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('#')) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ChatBot({ userSession, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingFaqs, setIsLoadingFaqs] = useState(false);
  const [faqError, setFaqError] = useState('');
  const [quickQuestions, setQuickQuestions] = useState([]);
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
    let isCurrent = true;
    setIsLoadingFaqs(true);
    setFaqError('');

    const headers = userSession?.access_token
      ? { Authorization: `Bearer ${userSession.access_token}` }
      : {};
    fetch(`${apiUrl}/chatbot/faqs`, { headers })
      .then((response) => readJson(response, 'No se pudieron cargar las preguntas frecuentes.'))
      .then((result) => {
        const faqs = result.preguntas_frecuentes;
        if (!Array.isArray(faqs) || !faqs.every((item) => typeof item.pregunta === 'string')) {
          throw new Error('El servidor devolvió preguntas frecuentes con un formato no válido.');
        }
        if (isCurrent) setQuickQuestions(faqs.map((item) => item.pregunta));
      })
      .catch((error) => {
        if (isCurrent) setFaqError(error.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoadingFaqs(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, userSession?.access_token]);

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
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      const headers = { 'Content-Type': 'application/json' };
      if (userSession?.access_token) {
        headers.Authorization = `Bearer ${userSession.access_token}`;
      }

      let response;
      try {
        response = await fetch(`${apiUrl}/chatbot/consultas`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            pregunta: trimmedQuestion,
            historial: messages
              .filter((item) => item.role === 'user' || item.role === 'assistant')
              .slice(-12)
              .map((item) => ({
                rol: item.role,
                texto: item.text,
              })),
          }),
        });
      } catch (error) {
        if (error instanceof TypeError) {
          throw new Error('No pude conectar con el servidor. Inténtalo nuevamente.');
        }
        throw error;
      }

      if (response.status === 401) onLogout?.();
      const result = await readJson(response, 'No pude procesar tu consulta en este momento.');
      if (typeof result.respuesta !== 'string') {
        throw new Error('El servidor devolvió una respuesta con un formato no válido.');
      }

      if (requestId !== requestIdRef.current) return;
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${requestId}`,
          role: 'assistant',
          text: result.respuesta,
          linkLabel: result.accion_texto,
          href: isSafeActionUrl(result.accion_url) ? result.accion_url : null,
        },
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
                {isLoadingFaqs && <p role="status">Cargando preguntas frecuentes…</p>}
                {faqError && <p role="status">{faqError} Puedes escribir tu consulta.</p>}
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
          <p className="chatbot-disclaimer">
            Sin Gemini configurado, las preguntas generales reciben respuestas simuladas y limitadas. No escribas contraseñas ni datos sensibles.
            Verifica precios y disponibilidad con el equipo.
          </p>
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
