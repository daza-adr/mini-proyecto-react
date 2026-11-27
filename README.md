# Mini proyecto React + FastAPI

Aplicación React con carrusel de fotos y registro de usuarios conectado a una API FastAPI y PostgreSQL en Neon. La API almacena un hash bcrypt de la contraseña, nunca la contraseña original.

## Requisitos

- Node.js
- npm
- Python 3.10 o posterior
- Una base de datos PostgreSQL en Neon

## Frontend

```bash
npm install
npm run dev
```

Vite muestra la dirección local, normalmente `http://localhost:5173`. El formulario usa `http://127.0.0.1:8000` por defecto. Para cambiarla, crea un archivo `.env` en la raíz con `VITE_API_URL=http://127.0.0.1:8000`.

## Despliegue en Render

El archivo `render.yaml` configura dos servicios gratuitos en la rama `main`: la API FastAPI y el frontend estático.

1. Sube los cambios a GitHub.
2. En Render, selecciona **New > Blueprint** y conecta `daza-adr/mini-proyecto-react`.
3. Durante la creación, Render pedirá `DATABASE_URL`. Pega allí la cadena de conexión de Neon; no la añadas a GitHub.
4. Despliega el Blueprint. La API y el frontend usarán sus URLs `onrender.com` configuradas en el archivo.

Si Render muestra URLs distintas por un conflicto de nombre, actualiza `CORS_ORIGINS` en la API con la URL del frontend y `VITE_API_URL` en el frontend con la URL de la API; guarda y redepliega ambos servicios. El servicio gratuito de FastAPI puede suspenderse cuando no se usa y tardar un poco en responder al primer acceso.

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

4. Abre `backend/.env` y sustituye `DATABASE_URL` por la cadena de conexión de Neon. Debe incluir `sslmode=require`. No compartas ni subas ese archivo; está excluido de Git.
5. Inicia FastAPI desde la carpeta `backend`:

   ```powershell
   python -m uvicorn app.main:app --reload
   ```

Si PowerShell no permite activar el entorno virtual, ejecuta `.\venv\Scripts\python.exe -m uvicorn app.main:app --reload` desde `backend`. La documentación interactiva está en `http://127.0.0.1:8000/docs`. La API ofrece `POST /usuarios` para registrar; `GET /usuarios` para listar; `GET /usuarios/{id}` para ver uno; `PUT /usuarios/{id}` para reemplazar sus datos; `PATCH /usuarios/{id}` para editar campos específicos; y `DELETE /usuarios/{id}` para eliminar. Las respuestas nunca incluyen el hash de la contraseña. La tabla `usuarios` se crea en Neon al iniciar la API.

El carrusel de fotos permanece disponible; las imágenes están en `src/assets/images`.
