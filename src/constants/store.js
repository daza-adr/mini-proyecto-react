export const STORE_NAME = 'DAZA GameStore';
export const WHATSAPP_PHONE = '573243628343';
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_PHONE}`;
export const STORE_LOCATION_URL = 'https://www.openstreetmap.org/?mlat=6.2480&mlon=-75.5720#map=16/6.2480/-75.5720';

export function createWhatsAppLink(message) {
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`;
}
