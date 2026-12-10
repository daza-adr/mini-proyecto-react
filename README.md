# DAZA GameStore

Tienda de demostración de videojuegos para PS5. Incluye catálogo con búsqueda, filtros, detalles, carrito persistente y una integración de checkout Wompi limitada a Sandbox. También incluye una página de servicios informativos. Los precios, inventario e imágenes deben actualizarse y validarse antes de publicar una tienda comercial.

## Requisitos

- Node.js
- npm

Python 3.10 y PostgreSQL en Neon solo son necesarios para ejecutar la API heredada descrita abajo.

## Frontend

```bash
npm install
npm run dev
```

Vite muestra la dirección local, normalmente `http://localhost:5173`. La navegación incluye productos con búsqueda y filtros, páginas de detalle, carrito persistente, checkout, historial de pedidos, servicios demostrativos, el catálogo original y un asistente virtual flotante. El chatbot envía sus preguntas a la API, carga sus preguntas frecuentes desde el backend y consulta pedidos solo mediante la sesión autenticada del cliente; no envía conversaciones a un servicio de IA. Para completar el checkout es obligatorio iniciar sesión; el backend asocia cada orden a la cuenta autenticada. En checkout se solicitan nombre completo, correo, teléfono, dirección, ciudad y departamento, y se revisan productos, cantidades, subtotal, costos adicionales y total antes de abrir Wompi Sandbox. El costo de envío figura como $0 solo en la demostración, no es una cotización real. Sin FastAPI se puede explorar el catálogo de respaldo, pero no se pueden crear sesiones de pago ni consultar pedidos. El carrito usa datos locales solo para mostrar un resumen; la API vuelve a calcular el monto con el catálogo del servidor. Los precios e inventario disponibles en el sitio son demostrativos y no deben utilizarse para ventas reales. Las imágenes de juegos sin arte autorizado son ilustrativas.

Los hooks personalizados `useVideojuegos` y `useCarousel` encapsulan la carga del catálogo y la navegación compartida de los carruseles.

## Despliegue en Render

El archivo `render.yaml` configura dos servicios gratuitos en la rama `main`: la API FastAPI y el frontend estático.

1. Sube los cambios a GitHub.
2. En Render, selecciona **New > Blueprint** y conecta `daza-adr/mini-proyecto-react`.
3. Durante la creación, Render pedirá `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SECRET_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y las credenciales Sandbox de Wompi (`WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`). Pega la conexión de Neon, define credenciales de administrador únicas, crea una API key en Resend y verifica el dominio/remitente que usarás. Obtén las llaves de prueba y el secreto de eventos desde Wompi; conserva todos los secretos solo en variables del backend. Genera `SECRET_KEY` con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. `FRONTEND_URL` apunta al sitio web. No añadas contraseñas ni claves a GitHub.
4. Despliega el Blueprint. La API y el frontend usarán sus URLs `onrender.com` configuradas en el archivo.

El catálogo puede mostrar datos de respaldo, pero el checkout y la verificación de pagos, además de registro, inicio de sesión, recuperación de contraseña y administración, requieren FastAPI y `VITE_API_URL`. El checkout valida las llaves `pub_test_`, `prv_test_` y `test_integrity_`, y bloquea explícitamente el entorno de producción. `POST /checkout/webhooks/wompi` valida el checksum firmado de eventos Sandbox y vuelve a consultar la transacción con la llave privada antes de persistir su estado; configura `WOMPI_EVENTS_SECRET` por separado de la llave privada y del secreto de integridad. El webhook admite eventos repetidos para que Wompi pueda reintentar notificaciones. Para aceptar pagos reales se necesitaría una implementación comercial aparte, precios e inventario reales, revisión operativa y configuración de producción.

## Backend

1. En Neon, crea un proyecto/base de datos y copia su cadena de conexión PostgreSQL.
2. Desde la carpeta `backend`, crea y activa un entorno virtual:

   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

3. Instala las dependencias y crea tu archivo de configuración:

   ```powershell
   pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

4. Abre `backend/.env` y configura `DATABASE_URL` con la cadena de conexión de Neon (debe incluir `sslmode=require`), `ADMIN_USERNAME`, `ADMIN_PASSWORD` y `SECRET_KEY`. Genera una clave segura con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Usa una contraseña de administrador única. No compartas ni subas este archivo; está excluido de Git.
5. Configura `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `FRONTEND_URL` y las credenciales Sandbox `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` en `backend/.env`. La API key se crea en Resend y el remitente debe estar verificado en esa cuenta. `FRONTEND_URL` debe usar HTTPS en Render; HTTP solo se admite para `localhost` durante desarrollo local. Configura en el panel Sandbox de Wompi la URL pública `https://mini-proyecto-react-api.onrender.com/checkout/webhooks/wompi` como destino de eventos. Nunca uses o publiques secretos de producción en esta integración demostrativa.
6. Inicia FastAPI desde la carpeta `backend`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

Si PowerShell no permite activar el entorno virtual, ejecuta `.\venv\Scripts\python.exe -m uvicorn app.main:app --reload` desde `backend`. La documentación interactiva está en `http://127.0.0.1:8000/docs`. `POST /checkout/session` requiere un token Bearer de cliente, recibe los datos de contacto y entrega, y los IDs/cantidades de productos; valida los datos, calcula el subtotal y total con el catálogo del servidor, guarda una instantánea asociada a la cuenta y devuelve una referencia única con la configuración del widget y su firma. `GET /checkout/transactions/{transaction_id}` consulta Wompi desde el backend con la llave privada y verifica el estado, referencia, moneda y monto antes de responder. Ambos endpoints de pago se limitan a Sandbox; el secreto privado no se envía al navegador. Wompi redirige a la página de resultado después del pago.

`POST /pedidos` crea un pedido mediante el mismo checkout autenticado; `GET /usuarios/me/pedidos` y `GET /usuarios/me/pedidos/{referencia}` devuelven únicamente compras pertenecientes a la cuenta autenticada. En el panel administrativo, `GET /admin/pedidos` permite buscar por referencia/cliente y filtrar por fechas y estados; `GET /admin/pedidos/{referencia}` consulta el detalle, `PATCH /admin/pedidos/{referencia}` actualiza el estado comercial (`PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED` o `CANCELLED`) y `GET /admin/pedidos/reportes` resume pedidos, pagos aprobados e ingresos por rango de fechas. Los estados de pago de Wompi se mantienen independientes del estado comercial del pedido. Todas las rutas administrativas requieren el token Bearer de administrador.

`GET /videojuegos` y `GET /videojuegos/{id}` exponen el catálogo público; el CRUD administrativo está en `/admin/videojuegos` y requiere un token de administrador. `GET /servicios` y `GET /servicios/{id}` consultan los servicios activos; el CRUD está en `/admin/servicios`, con borrado lógico y acceso administrativo. `GET /chatbot/faqs` entrega preguntas frecuentes y `POST /chatbot/consultas` procesa preguntas generales y de catálogo; el endpoint acepta opcionalmente un Bearer de cliente para consultar sus propios pedidos. No se acepta un ID de usuario enviado en el cuerpo. El frontend carga la lista de servicios y consume estas rutas del chatbot.

`POST /usuarios` registra cuentas, `POST /usuarios/login` autentica usuarios, `POST /usuarios/solicitar-recuperacion` envía un enlace de un solo uso válido por 30 minutos a través de la API HTTPS de Resend y `POST /usuarios/restablecer-contrasena` actualiza la contraseña; `POST /admin/login` autentica al administrador. La recuperación requiere una API key de Resend y un remitente verificado. Con el token Bearer, el panel permite crear usuarios en `POST /admin/usuarios`. Al iniciar, la API crea las tablas y carga el catálogo inicial una sola vez. Las imágenes de nuevos juegos deben proporcionarse como URL pública HTTP o HTTPS. Las respuestas nunca incluyen hashes de contraseñas.

Para validar la integración Wompi en Sandbox, usa la tarjeta `4242 4242 4242 4242` para simular una transacción aprobada o `4111 1111 1111 1111` para simular una rechazada; ambas aceptan cualquier fecha futura y CVC de tres dígitos. Otros números de tarjeta devuelven un error en Sandbox. Consulta [Datos de prueba en Sandbox](https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/) y [Widget & Checkout Web](https://docs.wompi.co/docs/colombia/widget-checkout-web/) en la documentación oficial. `PENDING` se muestra como pendiente, `DECLINED` como rechazado y `VOIDED` como cancelado/anulado.

Para ejecutar las pruebas del backend desde `backend`, usa `python -m unittest discover -s tests`.

Las cifras de ventas de la página son aproximadas y corresponden a anuncios públicos hechos en fechas distintas. Las imágenes de juegos sin arte autorizado son ilustrativas.
