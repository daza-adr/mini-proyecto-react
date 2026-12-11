# DAZA GameStore

Tienda de demostración de videojuegos para PS5. Incluye catálogo con búsqueda, filtros, detalles, carrito persistente y un checkout que simula los pagos sin conectarse a una pasarela ni realizar cobros. También incluye una página de servicios informativos. Los precios, inventario e imágenes deben actualizarse y validarse antes de publicar una tienda comercial.

## Requisitos

- Node.js
- npm

Python 3.10 y PostgreSQL en Neon solo son necesarios para ejecutar la API heredada descrita abajo.

## Frontend

```bash
npm install
npm run dev
```

Vite muestra la dirección local, normalmente `http://localhost:5173`. La navegación incluye productos con búsqueda y filtros, páginas de detalle, carrito persistente, checkout, historial de pedidos, servicios demostrativos, el catálogo original y un asistente virtual flotante. El chatbot conserva respuestas locales para la tienda y consulta pedidos solo mediante la sesión autenticada del cliente. Las preguntas generales que no coinciden con esas respuestas se envían desde la API a Gemini; solo se transmite el texto de la pregunta, no los datos de cuenta ni el historial de pedidos. El widget informa a los visitantes de este procesamiento y recomienda no escribir datos sensibles. Para completar el checkout es obligatorio iniciar sesión; el backend asocia cada orden a la cuenta autenticada. En checkout se solicitan nombre completo, correo, teléfono, dirección, ciudad y departamento, y se revisan productos, cantidades, subtotal, costos adicionales y total antes de confirmar el pago simulado. El botón de pago únicamente marca el pedido de demostración como aprobado; no solicita datos bancarios, no conecta con servicios externos y no realiza cobros. El costo de envío figura como $0 solo en la demostración, no es una cotización real. El carrito usa datos locales solo para mostrar un resumen; la API vuelve a calcular el monto con el catálogo del servidor. Los precios e inventario disponibles en el sitio son demostrativos y no deben utilizarse para ventas reales. Las imágenes de juegos sin arte autorizado son ilustrativas.

Los hooks personalizados `useVideojuegos` y `useCarousel` encapsulan la carga del catálogo y la navegación compartida de los carruseles.

## Despliegue en Render

El archivo `render.yaml` configura dos servicios gratuitos en la rama `main`: la API FastAPI y el frontend estático.

1. Sube los cambios a GitHub.
2. En Render, selecciona **New > Blueprint** y conecta `daza-adr/mini-proyecto-react`.
3. Durante la creación, Render pedirá `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SECRET_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y `GEMINI_API_KEY`. Pega la conexión de Neon, define credenciales de administrador únicas, configura el correo de Resend solo si usarás recuperación de contraseña y añade una clave de Gemini para habilitar respuestas libres. `GEMINI_MODEL` tiene por defecto `gemini-2.0-flash`. Genera `SECRET_KEY` con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. `FRONTEND_URL` apunta al sitio web. No añadas contraseñas ni claves a GitHub.
4. Despliega el Blueprint. La API y el frontend usarán sus URLs `onrender.com` configuradas en el archivo.

El catálogo y el carrito se pueden explorar sin FastAPI. El checkout simulado, el historial de pedidos, el registro, el inicio de sesión, la recuperación de contraseña y la administración requieren FastAPI y `VITE_API_URL`. La API crea pedidos con los precios del catálogo y guarda la aprobación simulada; no integra ninguna pasarela de pago.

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

4. Abre `backend/.env` y configura `DATABASE_URL` con la cadena de conexión de Neon (debe incluir `sslmode=require`), `ADMIN_USERNAME`, `ADMIN_PASSWORD` y `SECRET_KEY`. Genera una clave segura con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Usa una contraseña de administrador única. Configura `GEMINI_API_KEY` para habilitar respuestas libres; puedes cambiar el modelo con `GEMINI_MODEL`. No compartas ni subas este archivo; está excluido de Git.
5. Si usarás recuperación de contraseña, configura `RESEND_API_KEY` y `RESEND_FROM_EMAIL` en `backend/.env`; el remitente debe estar verificado en Resend. Configura `FRONTEND_URL` con la URL del frontend. No se requieren credenciales de pago.
6. Inicia FastAPI desde la carpeta `backend`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

Si PowerShell no permite activar el entorno virtual, ejecuta `.\venv\Scripts\python.exe -m uvicorn app.main:app --reload` desde `backend`. La documentación interactiva está en `http://127.0.0.1:8000/docs`. `POST /checkout/session` requiere un token Bearer de cliente, valida los datos, calcula el subtotal y total con el catálogo del servidor y guarda una instantánea asociada a la cuenta. `POST /checkout/orders/{reference}/simulate-payment` marca como aprobado el pago simulado del pedido autenticado; `GET /checkout/orders/{reference}` consulta su estado. Ninguna ruta se comunica con proveedores de pago y la simulación no realiza cobros.

`POST /pedidos` crea un pedido mediante el mismo checkout autenticado; `GET /usuarios/me/pedidos` y `GET /usuarios/me/pedidos/{referencia}` devuelven únicamente compras pertenecientes a la cuenta autenticada. En el panel de equipo, `GET /admin/pedidos` permite buscar por referencia/cliente y filtrar por fechas y estados; `GET /admin/pedidos/{referencia}` consulta el detalle y `PATCH /admin/pedidos/{referencia}` actualiza el estado comercial (`PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED` o `CANCELLED`). Los informes y datos resumidos del dashboard se consultan en `/admin/pedidos/reportes` y `/admin/pedidos/dashboard`.

`GET /videojuegos` y `GET /videojuegos/{id}` exponen el catálogo público; el CRUD del catálogo está en `/admin/videojuegos`. `GET /servicios` y `GET /servicios/{id}` consultan los servicios activos; el CRUD está en `/admin/servicios`, con borrado lógico. Las acciones de catálogo, servicios, clientes, pedidos y dashboard aceptan sesiones de empleado solo cuando el administrador las habilita. `GET /chatbot/faqs` entrega preguntas frecuentes y `POST /chatbot/consultas` procesa preguntas generales y de catálogo; el endpoint acepta opcionalmente un Bearer de cliente para consultar sus propios pedidos. No se acepta un ID de usuario enviado en el cuerpo.

`POST /usuarios` registra cuentas, `POST /usuarios/login` autentica clientes, `POST /usuarios/solicitar-recuperacion` envía un enlace de un solo uso válido por 30 minutos a través de Resend y `POST /usuarios/restablecer-contrasena` actualiza la contraseña. `POST /admin/login` autentica al administrador; desde su panel puede gestionar empleados (`GET/POST /admin/empleados`, `PATCH/DELETE /admin/empleados/{id}`) y cambiar permisos globales con `GET/PATCH /admin/permisos`. También puede ajustar permisos por cuenta mediante `GET/PATCH /admin/empleados/{id}/permisos` y `GET/PATCH /admin/usuarios/{id}/permisos`. Los permisos globales son el límite: un permiso individual puede restringir una función, pero no reactivar una función apagada globalmente. El backend aplica las restricciones tanto en la interfaz como en las rutas protegidas. Los empleados ingresan por `POST /empleados/login`. `GET /configuracion` publica únicamente qué funciones están habilitadas; los controles cubren las funciones del empleado y el registro/acceso, compras, historial de pedidos y chatbot de clientes. La recuperación requiere una API key de Resend y un remitente verificado. Al iniciar, la API crea las tablas y carga el catálogo inicial una sola vez. Las imágenes de nuevos juegos deben proporcionarse como URL pública HTTP o HTTPS. Las respuestas nunca incluyen hashes de contraseñas.

El chatbot usa primero sus respuestas locales de catálogo, servicios, pagos, contacto y pedidos. Las consultas libres usan Gemini si `GEMINI_API_KEY` está configurada; conserva únicamente los últimos mensajes visibles de la conversación para responder con contexto, pero el backend no reenvía datos de cuenta, contraseñas ni pedidos. Si la clave falta o el servicio no responde, la API muestra un error explícito.

Para ejecutar las pruebas del backend desde `backend`, usa `python -m unittest discover -s tests`.

Las cifras de ventas de la página son aproximadas y corresponden a anuncios públicos hechos en fechas distintas. Las imágenes de juegos sin arte autorizado son ilustrativas.
