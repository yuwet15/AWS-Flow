# AWS Flow Mapper

Herramienta de documentación y visualización de arquitecturas AWS. Permite registrar componentes reutilizables y crear diagramas de flujo conectando infraestructura con servicios.

## ¿Qué hace?

- Registrar componentes AWS (Lambdas, Workers, colas SQS) con nombre y servicio
- Crear diagramas de flujo arrastrando nodos al canvas
- Conectar nodos con edges que tienen etiquetas y condiciones
- Configurar URLs base globales para Proxy y API Gateway
- Auto-guardar cambios (debounce 1s) + guardado manual

## Stack

| Capa | Tecnología |
|------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Diagramas | React Flow (`@xyflow/react`) |
| Estilos | Tailwind CSS + dark mode |
| Routing | React Router v6 |
| Backend | Express 5 (Node.js) |
| Persistencia | Archivos JSON en disco (`/data`) |

## Estructura

```
aws-flow/
├── src/
│   ├── pages/
│   │   ├── Home.tsx          # Dashboard con estadísticas
│   │   ├── Components.tsx    # CRUD de componentes AWS
│   │   ├── Flows.tsx         # Lista de flujos
│   │   ├── FlowEditor.tsx    # Editor visual con canvas
│   │   └── Settings.tsx      # Configuración global de URLs
│   ├── components/
│   │   └── nodes/            # Nodos custom de React Flow
│   │       ├── ClientNode.tsx
│   │       ├── ProxyNode.tsx
│   │       ├── ApiGatewayNode.tsx
│   │       ├── LambdaNode.tsx
│   │       ├── WorkerNode.tsx
│   │       └── SqsNode.tsx
│   ├── api.ts                # Fetch wrappers para todos los endpoints
│   └── types.ts              # Interfaces TypeScript
├── data/
│   ├── config.json           # URLs globales (proxy, API gateway)
│   ├── components.json       # Todos los componentes AWS
│   ├── flows.json            # Todos los diagramas
│   └── services.json         # Nombres de servicios (autocomplete)
├── server.js                 # API REST Express (puerto 3001)
└── vite.config.ts            # Proxy /api → localhost:3001
```

## Instalación y uso

```bash
npm install
npm run dev       # Inicia Vite (5173) + Express (3001) en paralelo
```

```bash
npm run build     # Build de producción → /dist
npm run preview   # Preview del build
npm run server    # Solo Express, sin Vite
```

## Cómo funciona

### Flujo de datos

```
Browser (React) → /api/* → Vite proxy → Express (3001) → JSON files
```

El frontend nunca escribe directo al disco. Todo pasa por la API REST de Express, que lee y escribe los archivos en `/data`.

### Tipos de nodos

**Infraestructura** (fija por flujo, no reutilizable):
- `Client` — punto de entrada del flujo
- `Proxy` — muestra `METHOD /path` + URL base configurable
- `ApiGateway` — igual que Proxy, con su propio URL base

**Componentes** (registrados globalmente, reutilizables en múltiples flujos):
- `Lambda` — función serverless, con link directo a AWS Console
- `Worker` — proceso background, con link a AWS Console
- `SQS` — cola de mensajes, con link a AWS Console

### Editor de flujos

1. Panel izquierdo: arrastra nodos de infraestructura o componentes al canvas
2. Canvas: conecta nodos entre sí creando edges
3. Doble clic en edge: editar etiqueta y condición
4. Doble clic en nodo de infraestructura: renombrar
5. Tecla `Delete`: elimina nodos/edges seleccionados
6. Los cambios se auto-guardan cada 1 segundo de inactividad

### API REST

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET/PUT | `/api/config` | Configuración global |
| GET/POST | `/api/components` | Listar / crear componente |
| PUT/DELETE | `/api/components/:id` | Editar / eliminar componente |
| GET/POST | `/api/flows` | Listar / crear flujo |
| GET/PUT/DELETE | `/api/flows/:id` | Obtener / editar / eliminar flujo |
| GET/POST/DELETE | `/api/services` | Servicios para autocomplete |

### Modelos de datos

```typescript
AWSComponent { id, kind, name, service, awsUrl?, description?, createdAt }

Flow {
  id, name, description?
  nodes: FlowNode[]    // { id, kind, componentId?, infraKind?, position }
  edges: FlowEdge[]    // { id, source, target, condition?, label? }
  createdAt, updatedAt
}

GlobalConfig { proxyBaseUrl, apiGatewayBaseUrl }
```

## Consideraciones

- Requiere ancho mínimo de pantalla: 1280px
- Sin base de datos — toda la persistencia es en archivos JSON locales
- Sin variables de entorno — URLs configurables desde la UI en Settings
- Para producción: servir `/dist` estático + correr `node server.js` por separado
