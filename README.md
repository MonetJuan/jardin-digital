# Jardín digital personal

Proyecto integrador del módulo 3 de Nuevas tecnologías de desarrollo. Trabajo individual de Juan Camilo Sánchez Posada. Espacio de lectura y escritura sin métricas públicas ni scroll infinito. Esta versión mínima trabaja con notas de texto y etiquetas.

## Funcionalidades
1. Registro e inicio de sesión con JWT, cierre de sesión y panel privado.
2. Crear, consultar, editar y eliminar publicaciones propias.
3. Explorar publicaciones públicas y filtrar por etiqueta.

## Tecnologías y organización
- React 19.1.1: componentes funcionales y hooks useAuth y useRequest.
- Vite 6.3.6: desarrollo, proxy y compilación.
- Bootstrap 5.3.3: formularios, tarjetas, alertas y botones; CSS propio.
- Fetch API: cliente HTTP; comprueba response.ok y propaga errores.
- Context API: comparte usuario y sesión.
- Node.js 22: API REST, JWT HS256, contraseñas con scrypt y sal aleatoria; JSON local.
- Playwright (Python): pruebas de navegador y HTTP. Node Test: pruebas adicionales de API real.

```text
src/auth/      autenticación y contexto
src/garden/    exploración y panel
src/shared/    cliente HTTP, hook asíncrono y UI
server/        API y persistencia
tests/         pruebas HTTP y Playwright
evidence/      evidencias
.github/       integración continua
```

## Instalación
Requisitos: Node.js 22+, npm y Python 3.10+.

```bash
npm install
npm run build
npm start
```
Abrir http://localhost:3000. Para desarrollo, npm run api y npm run dev en terminales distintas.

No subir data/, secretos ni credenciales. En producción definir JWT_SECRET aleatorio y NODE_ENV=production. El JWT dura una hora y se guarda en sessionStorage; el cierre elimina el token local. La API verifica que solo el autor pueda editar o eliminar. MVP académico: falta rate limiting, revocación y almacenamiento duradero; no usar contraseñas reales.

## API REST
| Método y ruta | Éxito | Errores |
|---|---|---|
| POST /api/auth/register | 201 user, token | 400, 409 |
| POST /api/auth/login | 200 user, token | 401 |
| GET /api/auth/me | 200 user | 401 |
| GET /api/posts?tag=Música | 200 posts | — |
| GET /api/my-posts | 200 posts | 401 |
| POST /api/posts | 201 post | 400, 401 |
| PUT /api/posts/:id | 200 post | 400, 401, 403, 404 |
| DELETE /api/posts/:id | 200 id, deleted | 401, 403, 404 |

Enviar Authorization: Bearer TOKEN en operaciones privadas y Content-Type: application/json para POST y PUT. Errores: objeto con message. Publicaciones: id, title, tag, body, author, owner y created.

## Pruebas
```bash
npm run test:http
npm run build
pip install -r requirements.txt
python -m playwright install chromium
npm test
```
Ambas suites inician un servidor aislado con datos temporales. CAPTURE_EVIDENCE=1 activa capturas. GitHub Actions está configurado para ejecutar compilación y pruebas. La suite HTTP local obtuvo 9/9 aprobadas; el extracto del registro se encuentra en `evidence/http-resultados.txt`. La compilación y las siete pruebas de navegador siguen pendientes de una ejecución exitosa verificada.

## Despliegue
Repositorio: https://github.com/MonetJuan/jardin-digital
URL de producción (facilitada tras desplegar): https://jardin-digital.onrender.com/ — comprobación independiente pendiente.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2FMonetJuan%2Fjardin-digital)

La configuración indica `plan: free`. Revisar que la pantalla de confirmación indique el plan gratuito antes de autorizar.
render.yaml configura un servicio Node en Render. El plan gratuito no dispone de almacenamiento persistente: los datos pueden perderse al reiniciar. Verificar /api/health, registrar una cuenta de prueba y publicar una nota para comprobar funcionamiento.

## Alcance
Se conserva la propuesta del Jardín Digital pero se priorizan notas de texto, etiquetas y gestión propia. No incluye audio, fotos, RSS ni enlaces bidireccionales. Cada cuenta registrada puede escribir y editar únicamente sus publicaciones.
