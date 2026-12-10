# DAZA GameStore

Catálogo informativo de videojuegos disponibles para PS5. Incluye exclusivos de consola y títulos multiplataforma como GTA VI. Cada ficha muestra descripción, año, ventas reportadas y precios de ejemplo de DAZA GameStore, con atención por WhatsApp. Los precios e imágenes de producto deben actualizarse antes de publicar la tienda.

## Requisitos

- Node.js
- npm

Python 3.10 y PostgreSQL en Neon solo son necesarios para ejecutar la API heredada descrita abajo.

## Frontend

```bash
npm install
npm run dev
```

Vite muestra la dirección local, normalmente `http://localhost:5173`. El catálogo tiene un carrusel automático con controles manuales y enlaces de consulta por WhatsApp. La página interna «Quiénes somos» está disponible desde la navegación principal y también para administradores. Sin la API se muestra un catálogo de respaldo; para reflejar los cambios hechos por el administrador, registrar usuarios e iniciar sesiones se requiere FastAPI. El inicio de sesión de clientes permite mantener la sesión en este navegador; se cierra al expirar el token o al cerrar sesión. El formulario «¿Olvidaste tu contraseña?» solicita el correo de la cuenta y envía un enlace de un solo uso válido por 30 minutos cuando Resend está configurado. El registro solicita nombre y apellido (entre 2 y 30 caracteres), tipo y número de documento, dirección, teléfono, correo y contraseña, además de requerir autorización para tratar los datos personales con el fin de crear y administrar la cuenta. La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un máximo de 72 bytes UTF-8; la confirmación debe coincidir. Los requisitos aparecen junto a cada campo antes de enviar el formulario y los datos del perfil también se pueden gestionar desde el panel administrativo. Los precios están en COP como ejemplos editables y deben confirmarse con los valores reales de la tienda antes de publicar. Las imágenes de juegos sin arte autorizado son ilustrativas.

Los hooks personalizados `useVideojuegos` y `useCarousel` encapsulan la carga del catálogo y la navegación compartida de los carruseles.

## Despliegue en Render

El archivo `render.yaml` configura dos servicios gratuitos en la rama `main`: la API FastAPI y el frontend estático.

1. Sube los cambios a GitHub.
2. En Render, selecciona **New > Blueprint** y conecta `daza-adr/mini-proyecto-react`.
3. Durante la creación, Render pedirá `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SECRET_KEY`, `RESEND_API_KEY` y `RESEND_FROM_EMAIL`. Pega la conexión de Neon, define credenciales de administrador únicas, crea una API key en Resend y verifica el dominio/remitente que usarás. Genera `SECRET_KEY` con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. `FRONTEND_URL` apunta al sitio web. No añadas contraseñas ni claves a GitHub.
4. Despliega el Blueprint. La API y el frontend usarán sus URLs `onrender.com` configuradas en el archivo.

El catálogo es estático, pero las funciones de registro, inicio de sesión, recuperación de contraseña y administración requieren que FastAPI esté desplegada y que `VITE_API_URL` apunte a ella. Si no necesitas esas funciones, el frontend puede servirse sin la API.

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
5. Configura `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y `FRONTEND_URL` en `backend/.env`. La API key se crea en Resend y el remitente debe estar verificado en esa cuenta.
6. Inicia FastAPI desde la carpeta `backend`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

Si PowerShell no permite activar el entorno virtual, ejecuta `.\venv\Scripts\python.exe -m uvicorn app.main:app --reload` desde `backend`. La documentación interactiva está en `http://127.0.0.1:8000/docs`. `POST /usuarios` registra cuentas, `POST /usuarios/login` autentica usuarios, `POST /usuarios/solicitar-recuperacion` envía un enlace de un solo uso válido por 30 minutos a través de la API HTTPS de Resend y `POST /usuarios/restablecer-contrasena` actualiza la contraseña; `POST /admin/login` autentica al administrador. La recuperación requiere una API key de Resend y un remitente verificado. Con el token Bearer, el panel permite crear usuarios en `POST /admin/usuarios` y hacer CRUD de videojuegos en `/admin/videojuegos`; `GET /videojuegos` sirve el catálogo público que aparece en el slider. Al iniciar, la API crea las tablas y carga el catálogo inicial una sola vez. Las imágenes de nuevos juegos deben proporcionarse como URL pública HTTP o HTTPS. Las respuestas nunca incluyen hashes de contraseñas.

Para ejecutar las pruebas del backend desde `backend`, usa `python -m unittest discover -s tests`.

Las cifras de ventas de la página son aproximadas y corresponden a anuncios públicos hechos en fechas distintas. Las imágenes de juegos sin arte autorizado son ilustrativas.
