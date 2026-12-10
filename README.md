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

Vite muestra la dirección local, normalmente `http://localhost:5173`. La navegación incluye productos con búsqueda y filtros, páginas de detalle, carrito persistente, servicios demostrativos y el catálogo original. Sin FastAPI se puede explorar el catálogo de respaldo, pero no se pueden crear sesiones de pago ni verificar transacciones. El carrito usa datos locales solo para mostrar un resumen; la API vuelve a calcular el monto con el catálogo del servidor. Los precios e inventario disponibles en el sitio son demostrativos y no deben utilizarse para ventas reales. Las imágenes de juegos sin arte autorizado son ilustrativas.

Los hooks personalizados `useVideojuegos` y `useCarousel` encapsulan la carga del catálogo y la navegación compartida de los carruseles.

## Despliegue en Render

El archivo `render.yaml` configura dos servicios gratuitos en la rama `main`: la API FastAPI y el frontend estático.

1. Sube los cambios a GitHub.
2. En Render, selecciona **New > Blueprint** y conecta `daza-adr/mini-proyecto-react`.
3. Durante la creación, Render pedirá `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SECRET_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y las tres credenciales Sandbox de Wompi (`WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`). Pega la conexión de Neon, define credenciales de administrador únicas, crea una API key en Resend y verifica el dominio/remitente que usarás. Obtén las llaves de prueba desde Wompi y conserva la llave privada y el secreto de integridad solo en variables del backend. Genera `SECRET_KEY` con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. `FRONTEND_URL` apunta al sitio web. No añadas contraseñas ni claves a GitHub.
4. Despliega el Blueprint. La API y el frontend usarán sus URLs `onrender.com` configuradas en el archivo.

El catálogo puede mostrar datos de respaldo, pero el checkout y la verificación de pagos, además de registro, inicio de sesión, recuperación de contraseña y administración, requieren FastAPI y `VITE_API_URL`. El checkout valida las llaves `pub_test_`, `prv_test_` y `test_integrity_`, y bloquea explícitamente el entorno de producción. Para aceptar pagos reales se necesitaría una implementación comercial aparte, precios e inventario reales, revisión operativa y configuración de producción.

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
5. Configura `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `FRONTEND_URL` y las llaves de integración Sandbox `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET` en `backend/.env`. La API key se crea en Resend y el remitente debe estar verificado en esa cuenta. Nunca uses o publiques secretos de producción en esta integración demostrativa.
6. Inicia FastAPI desde la carpeta `backend`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

Si PowerShell no permite activar el entorno virtual, ejecuta `.\venv\Scripts\python.exe -m uvicorn app.main:app --reload` desde `backend`. La documentación interactiva está en `http://127.0.0.1:8000/docs`. `POST /checkout/session` acepta el correo y los IDs/cantidades de los productos, calcula los precios en la API, crea una referencia única y devuelve la configuración del widget y su firma. `GET /checkout/transactions/{transaction_id}` consulta Wompi desde el backend con la llave privada y verifica el estado, referencia, moneda y monto antes de responder. Ambos endpoints se limitan a Sandbox; el secreto privado no se envía al navegador. Wompi redirige a la página de resultado después del pago. `POST /usuarios` registra cuentas, `POST /usuarios/login` autentica usuarios, `POST /usuarios/solicitar-recuperacion` envía un enlace de un solo uso válido por 30 minutos a través de la API HTTPS de Resend y `POST /usuarios/restablecer-contrasena` actualiza la contraseña; `POST /admin/login` autentica al administrador. La recuperación requiere una API key de Resend y un remitente verificado. Con el token Bearer, el panel permite crear usuarios en `POST /admin/usuarios` y hacer CRUD de videojuegos en `/admin/videojuegos`; `GET /videojuegos` sirve el catálogo público. Al iniciar, la API crea las tablas y carga el catálogo inicial una sola vez. Las imágenes de nuevos juegos deben proporcionarse como URL pública HTTP o HTTPS. Las respuestas nunca incluyen hashes de contraseñas.

Para ejecutar las pruebas del backend desde `backend`, usa `python -m unittest discover -s tests`.

Las cifras de ventas de la página son aproximadas y corresponden a anuncios públicos hechos en fechas distintas. Las imágenes de juegos sin arte autorizado son ilustrativas.
