# Jardín digital personal

Proyecto integrador del módulo 3 de Nuevas Tecnologías de Desarrollo — Fundación Universitaria Konrad Lorenz.

**Integrante:** Juan Camilo Sánchez Posada (trabajo individual).

El jardín digital es un espacio para publicar y consultar escritos breves, organizados por temas. La idea es tener un lugar de lectura y escritura sin métricas de popularidad ni desplazamiento infinito.

- Aplicación: https://jardin-digital.onrender.com/
- Repositorio: https://github.com/MonetJuan/jardin-digital

## Funcionalidades

1. Registro, inicio y cierre de sesión con JWT y acceso al panel privado.
2. Creación, consulta, edición y eliminación de publicaciones propias (CRUD).
3. Exploración pública de publicaciones y filtrado por etiqueta.

Las publicaciones de ejemplo permiten explorar el jardín sin iniciar sesión. Cada cuenta registrada puede gestionar únicamente sus propios escritos.

## Tecnologías

| Tecnología | Uso en el proyecto |
|---|---|
| React 19.1.1 | Componentes funcionales y hooks personalizados |
| Vite 6.3.6 | Entorno de desarrollo y compilación |
| Bootstrap 5.3.3 | Formularios, tarjetas, alertas y botones |
| Fetch API | Peticiones HTTP y manejo de respuestas |
| Context API | Estado compartido de la sesión |
| Node.js 22 | API REST y persistencia en JSON |
| Playwright y Node Test | Pruebas de integración y HTTP |
| Render | Alojamiento del frontend y la API |

React es una librería de interfaz, mientras que Vite es una herramienta de desarrollo. Se eligió React por la posibilidad de separar el jardín en componentes reutilizables y mantener la lógica de sesión fuera de las vistas. Los hooks `useAuth` y `useRequest` permiten reutilizar el acceso a la sesión y el manejo de los estados de carga, éxito y error.

## Estructura

```text
src/
  auth/         Autenticación y contexto
  garden/       Exploración y panel privado
  shared/       Cliente HTTP, hooks y componentes comunes
server/         API REST y almacenamiento
tests/          Pruebas HTTP y de navegador
evidence/       Registro de resultados
.github/        Integración continua
render.yaml     Configuración de alojamiento
```

## Ejecución local

Requisitos: Node.js 22 o superior, npm y Python 3.10+ para las pruebas de navegador.

```bash
git clone https://github.com/MonetJuan/jardin-digital.git
cd jardin-digital
npm install
npm run build
npm start
```

Abrir http://localhost:3000. Para trabajar en modo desarrollo, ejecutar `npm run api` y `npm run dev` en terminales separadas.

## API REST

| Método y ruta | Respuesta correcta | Errores previstos |
|---|---|---|
| POST /api/auth/register | 201 user, token | 400, 409 |
| POST /api/auth/login | 200 user, token | 401 |
| GET /api/auth/me | 200 user | 401 |
| GET /api/posts | 200 posts | — |
| GET /api/my-posts | 200 posts | 401 |
| POST /api/posts | 201 post | 400, 401 |
| PUT /api/posts/:id | 200 post | 400, 401, 403, 404 |
| DELETE /api/posts/:id | 200 id, deleted | 401, 403, 404 |

La ruta pública de publicaciones admite el parámetro `tag`. En las operaciones privadas se envía el encabezado `Authorization: Bearer TOKEN`. Las solicitudes con cuerpo utilizan `Content-Type: application/json`. Las respuestas de error contienen el campo `message`.

El JWT se firma con HS256 y tiene una vigencia de una hora. Se conserva en `sessionStorage` y se elimina al cerrar sesión. Las contraseñas se almacenan con scrypt y sal aleatoria. El servidor valida la identidad del autor antes de permitir cambios en las publicaciones.

## Pruebas

**API HTTP:**

```bash
npm run test:http
```

Resultado registrado: 9 pruebas aprobadas de 9. Consultar [registro de ejecución](evidence/http-resultados.txt).

**Integración de navegador:**

```bash
npm run build
pip install -r requirements.txt
python -m playwright install chromium
npm test
```

La suite de Playwright contiene siete casos de registro, autenticación incorrecta, acceso privado, carga y filtrado, CRUD, cierre e inicio de sesión y correo duplicado. Las suites utilizan un servidor y archivos de datos temporales. Los resultados de navegador se consultan en [Actions](https://github.com/MonetJuan/jardin-digital/actions), cuando se ejecuta el flujo de integración. El registro HTTP no equivale a una ejecución de Playwright.

## Despliegue

El archivo `render.yaml` configura un servicio web Node en el plan gratuito de Render. El servidor entrega los archivos compilados por Vite y atiende las peticiones de la API en el mismo dominio. La ruta `/api/health` permite consultar el estado del servicio.

Las variables de producción son `NODE_ENV=production` y `JWT_SECRET`. No se deben publicar archivos de datos, secretos ni credenciales.

## Alcance

La versión académica se concentra en escritos y etiquetas. El contenido multimedia, RSS y enlaces entre notas quedan fuera de esta versión. El almacenamiento JSON del servicio gratuito puede perderse al reiniciar la instancia. Para un uso real serían necesarios almacenamiento persistente, límites de intentos de autenticación y revocación de tokens. No utilizar contraseñas de cuentas personales en la demostración.
