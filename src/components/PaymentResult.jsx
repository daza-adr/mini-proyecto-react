import { useEffect, useState } from 'react';
import { apiUrl } from '../hooks/useVideojuegos.js';

const statusLabels = {
  APPROVED: 'Pago simulado aprobado',
  PENDING: 'Pago pendiente',
  DECLINED: 'Pago simulado rechazado',
  VOIDED: 'Pago simulado cancelado',
  ERROR: 'No se pudo completar la simulación',
};

const statusDescriptions = {
  APPROVED: 'El pedido se marcó como pagado para esta demostración. No se realizó ningún cobro.',
  PENDING: 'El pago simulado todavía está pendiente.',
  DECLINED: 'El pago simulado no fue aprobado.',
  VOIDED: 'El pago simulado fue cancelado.',
  ERROR: 'Ocurrió un error durante la simulación.',
};

export default function PaymentResult({ orderReference, onPaymentApproved }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function checkStatus() {
    if (!orderReference) return;
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(
        `${apiUrl}/checkout/orders/${encodeURIComponent(orderReference)}`,
      );
      let body;
      try {
        body = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta de pago no válida.');
      }
      if (!response.ok) {
        throw new Error(typeof body.detail === 'string' ? body.detail : 'No se pudo verificar el pago.');
      }
      setResult(body);
      if (body.status === 'APPROVED') onPaymentApproved();
    } catch (requestError) {
      setError(requestError instanceof TypeError
        ? 'No se pudo conectar con el servidor de pagos.'
        : requestError.message || 'No se pudo verificar el estado del pago.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    checkStatus();
  }, [orderReference]);

  return (
    <section className="shop-page payment-result-page" aria-labelledby="payment-result-title">
      <p className="section-eyebrow">05 // ESTADO DEL PEDIDO</p>
      <h1 id="payment-result-title">Resultado del pago</h1>
      {!orderReference ? (
        <p role="alert">No encontramos la referencia del pedido en el enlace.</p>
      ) : (
        <>
          {isLoading && <p role="status">Consultando el estado del pedido…</p>}
          {error && <p className="form-message" role="alert">{error}</p>}
          {result && (
            <div className={`payment-status payment-status-${result.status.toLowerCase()}`} role="status">
              <strong>{statusLabels[result.status] || 'Estado de pago recibido'}</strong>
              <span>{result.status_message || statusDescriptions[result.status] || 'Consulta nuevamente para conocer el estado actualizado.'}</span>
              <span>Referencia: {result.reference}</span>
            </div>
          )}
          <button className="store-secondary-button" type="button" onClick={checkStatus} disabled={isLoading}>
            Consultar estado nuevamente
          </button>
        </>
      )}
      <p className="shop-disclaimer">Este resultado es una simulación. No se realizó ningún cobro.</p>
      <a className="store-primary-button" href="#productos">Volver a productos</a>
    </section>
  );
}
