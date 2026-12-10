import { useEffect, useState } from 'react';
import { apiUrl } from '../hooks/useVideojuegos.js';

const statusLabels = {
  APPROVED: 'Pago aprobado en sandbox',
  PENDING: 'Pago pendiente',
  DECLINED: 'Pago rechazado',
  VOIDED: 'Pago cancelado o anulado',
  CANCELLED: 'Pago cancelado',
  ERROR: 'No se pudo procesar el pago',
};

const statusDescriptions = {
  APPROVED: 'La transacción fue confirmada por Wompi.',
  PENDING: 'La transacción todavía está en proceso. Puedes volver a consultar su estado.',
  DECLINED: 'La transacción no fue aprobada. Puedes intentarlo de nuevo con otro método de prueba.',
  VOIDED: 'La transacción fue cancelada o anulada.',
  CANCELLED: 'La transacción fue cancelada.',
  ERROR: 'Ocurrió un error durante el proceso de pago.',
};

export default function PaymentResult({ transactionId, onPaymentApproved }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function checkStatus() {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(
        `${apiUrl}/checkout/transactions/${encodeURIComponent(transactionId)}`,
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
  }, [transactionId]);

  return (
    <section className="shop-page payment-result-page" aria-labelledby="payment-result-title">
      <p className="section-eyebrow">05 // ESTADO DEL PEDIDO</p>
      <h1 id="payment-result-title">Resultado del pago</h1>
      {!transactionId ? (
        <p role="alert">No encontramos el identificador de la transacción en el enlace de retorno de Wompi.</p>
      ) : (
        <>
          {isLoading && <p role="status">Consultando el estado directamente con el servidor de Wompi…</p>}
          {error && <p className="form-message" role="alert">{error}</p>}
          {result && (
            <div className={`payment-status payment-status-${result.status.toLowerCase()}`} role="status">
              <strong>{statusLabels[result.status] || 'Estado de pago recibido'}</strong>
              <span>{result.status_message || statusDescriptions[result.status] || 'Consulta nuevamente para conocer el estado actualizado.'}</span>
              <span>Referencia: {result.reference}</span>
              <span>ID de transacción: {result.transaction_id}</span>
            </div>
          )}
          <button className="store-secondary-button" type="button" onClick={checkStatus} disabled={isLoading}>
            Consultar estado nuevamente
          </button>
        </>
      )}
      <p className="shop-disclaimer">Esta integración está limitada a transacciones de demostración en sandbox.</p>
      <a className="store-primary-button" href="#productos">Volver a productos</a>
    </section>
  );
}
