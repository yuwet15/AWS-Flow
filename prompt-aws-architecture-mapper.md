# Prompt: AWS Architecture Flow Mapper

## Objetivo
Crea una aplicación web dinámica y local (sin backend externo) para documentar y visualizar arquitecturas AWS. La app permite registrar componentes reutilizables (Lambdas, Workers, Colas SQS) y conectarlos visualmente en flujos junto a nodos de infraestructura (Proxy, API Gateway, Client).

---

## Stack sugerido
- **Frontend:** React + TypeScript + Vite
- **Estilos:** Tailwind CSS
- **Diagramas:** React Flow (https://reactflow.dev)
- **Persistencia:** archivos JSON locales en disco con un servidor Express mínimo corriendo junto a Vite via `concurrently`
- **Íconos:** Lucide React

---

## Estructura de datos

### Configuración global (`data/config.json`)
```ts
interface GlobalConfig {
  proxyBaseUrl: string;       // ej: "https://proxy.miapp.com"
  apiGatewayBaseUrl: string;  // ej: "https://api.miapp.com"
}
```

### Componentes reutilizables (`data/components.json`)
Solo lambdas, workers y colas SQS. Son entidades globales que se crean una vez y se reutilizan en múltiples flujos.

```ts
type ComponentKind = 'lambda' | 'worker' | 'sqs';

interface AWSComponent {
  id: string;           // uuid
  kind: ComponentKind;
  name: string;
  service: string;      // servicio al que pertenece, ej: "Payments", "Auth"
  awsUrl?: string;      // link directo a la consola AWS
  description?: string;
  createdAt: string;
}
```

### Flujos (`data/flows.json`)
```ts
// Nodos de infraestructura — se instancian en el canvas, no se "crean" antes
type InfraKind = 'client' | 'proxy' | 'apigateway';

interface FlowNode {
  id: string;
  kind: 'component' | 'infra';

  // Si kind === 'component':
  componentId?: string;   // referencia a AWSComponent

  // Si kind === 'infra':
  infraKind?: InfraKind;
  // Para 'proxy': método HTTP + path, ej: "POST /payments". URL base en config global.
  // Para 'apigateway': método HTTP + path, ej: "POST /api/payments". URL base en config global.
  // Para 'client': solo un label opcional
  infraLabel?: string;

  position: { x: number; y: number };
}

interface FlowEdge {
  id: string;
  source: string;      // FlowNode id
  target: string;      // FlowNode id
  condition?: string;  // ej: "si monto > $1000"
  label?: string;
}

interface Flow {
  id: string;
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  createdAt: string;
  updatedAt: string;
}
```

---

## Funcionalidades requeridas

### 1. Configuración global (`/settings`)
- Página simple con dos campos: URL base del Proxy y URL base del API Gateway
- Se guarda en `data/config.json`
- Estas URLs se muestran como referencia en los nodos del canvas (solo informativo — el path por nodo es lo editable)

### 2. Gestión de componentes (`/components`)
- Listado agrupado por `kind` (Lambdas / Workers / Colas SQS)
- Crear / editar / eliminar
- Formulario: kind (selector), nombre, servicio (con autocompletado de servicios ya ingresados), URL consola AWS, descripción
- Badge de color por tipo:
  - `lambda` → verde
  - `worker` → naranja
  - `sqs` → amarillo

### 3. Gestión de flujos (`/flows`)
- Listado con nombre, fecha de modificación y cantidad de nodos
- Crear / renombrar / eliminar flujos
- Abrir flujo en el editor visual

### 4. Editor visual de flujos (`/flows/:id`)
- Canvas basado en **React Flow**
- **Panel lateral izquierdo** con dos secciones:
  1. **Infraestructura** — botones para arrastrar al canvas: `Client`, `Proxy`, `API Gateway`
  2. **Componentes** — lista de todos los componentes (lambda/worker/sqs) agrupados por servicio, arrastrables al canvas
- Al soltar un nodo en el canvas:
  - Si es `Client`: se crea con label "Client" editable
  - Si es `Proxy`: popup para ingresar método HTTP (GET/POST/PUT/DELETE/PATCH) + path. El nodo muestra `POST /payments`. URL base en tooltip.
  - Si es `API Gateway`: popup para ingresar método HTTP (GET/POST/PUT/DELETE/PATCH) + path. El nodo muestra `POST /api/payments`. URL base en tooltip.
  - Si es componente (lambda/worker/sqs): el nodo muestra nombre, servicio, ícono del tipo y link a AWS clicable
- Click en un nodo de infra ya existente → editar su path/label
- Click en un edge → panel/modal para editar `condition` y `label`
- Auto-save con debounce de 1s + botón manual de guardado
- Tecla `Delete` elimina nodo o edge seleccionado
- Mini-mapa esquina inferior derecha
- Controles de zoom (fit view, zoom in/out)

### 5. Nodos visuales en el canvas

| Tipo | Color | Forma | Ícono |
|------|-------|-------|-------|
| Client | gris claro | rectángulo | Monitor |
| Proxy | gris azulado | rectángulo | Shield |
| API Gateway | azul | rectángulo | Globe |
| Lambda | verde | rectángulo redondeado | Zap |
| Worker | naranja | rectángulo redondeado | Settings |
| SQS | amarillo | rectángulo | Layers |

Cada nodo muestra:
- Ícono + nombre/label principal
- Subtítulo (servicio para lambda/worker, path para proxy/apigateway)
- Ícono de link externo clicable si tiene URL (lambda, worker, sqs)
- Para proxy/apigateway: tooltip con la URL base completa al hacer hover

### 6. Relaciones soportadas
Cualquier nodo puede conectarse a cualquier otro — no imponer restricciones. Casos típicos:
- Client → Proxy → API Gateway → Lambda
- Lambda → SQS (con condición opcional)
- SQS → Worker
- Worker → SQS (worker puede publicar a otra cola)
- Lambda → Lambda

---

## Persistencia con JSON en disco

Servidor Express en `server.js` que corre junto a Vite con `concurrently`:

```
GET    /api/config              → lee data/config.json
PUT    /api/config              → guarda config global

GET    /api/components          → lista componentes
POST   /api/components          → crea componente
PUT    /api/components/:id      → actualiza
DELETE /api/components/:id      → elimina

GET    /api/flows               → lista flujos (sin nodes/edges, solo metadata)
GET    /api/flows/:id           → flujo completo
POST   /api/flows               → crea flujo
PUT    /api/flows/:id           → actualiza (posiciones + edges)
DELETE /api/flows/:id           → elimina
```

Inicializar archivos vacíos si no existen:
- `data/config.json` → `{ "proxyBaseUrl": "", "apiGatewayBaseUrl": "" }`
- `data/components.json` → `[]`
- `data/flows.json` → `[]`

---

## UX y detalles

- Navegación con React Router: `/`, `/components`, `/flows`, `/flows/:id`, `/settings`
- Home `/`: resumen — cantidad de lambdas, workers, colas SQS, flujos
- Cuando un componente es editado (nombre, URL), los nodos en todos los flujos reflejan el cambio automáticamente — los nodos guardan `componentId`, no una copia de los datos
- Toasts de confirmación al guardar/eliminar
- Confirmar antes de eliminar cualquier entidad
- Si se elimina un componente que está siendo usado en algún flujo, advertir cuáles flujos se verían afectados
- Desktop-first, mínimo 1280px de ancho
- Dark mode con Tailwind (`dark:` classes), toggle en el header

---

## Consideraciones importantes
- No existe concepto de "módulo" — la agrupación es por `servicio` en los componentes y por `flujo` en el canvas
- Proxy y API Gateway tienen **una sola URL base global** (en `/settings`), pero cada instancia en el canvas tiene su propio **path** editable
- Un worker puede enviar mensajes a otra cola SQS — se modela como edge normal `worker → sqs` con condición opcional
- Una lambda puede conectarse a múltiples colas SQS con distintas condiciones — cada conexión es un edge separado con su propia `condition`
- Los componentes (lambda/worker/sqs) son globales y reutilizables: la misma lambda puede aparecer en múltiples flujos
