export const STORE_NAME = 'DAZA GameStore';
export const WHATSAPP_PHONE = '573243628343';
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_PHONE}`;

export function createWhatsAppLink(message) {
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`;
}
