# Ágora — Asistente Virtual Modular

**Ágora** es una aplicación web full-stack de asistente virtual moderna, visual y totalmente responsive. Permite conversar en tiempo real conectándose a **Ollama** (local o remoto), a **Hermes** mediante APIs externas compatibles con OpenAI, o al **motor integrado**, combinando comandos de voz en español, un sistema extensible de plugins y un panel de control avanzado.

---

## Características principales

- **Múltiples motores de IA con streaming SSE**:
  - **Ollama**: conexión directa desde el navegador (`http://localhost:11434`) o mediante proxy del servidor para instancias remotas o tunelizadas, con descubrimiento automático de modelos (`/api/tags`).
  - **Hermes / API Externa (OpenAI-compatible)**: soporte para endpoints `/v1/chat/completions` y `/v1/models`, clave Bearer opcional, cabeceras HTTP personalizadas y modo proxy para evitar bloqueos CORS.
  - **Asistente Integrado**: motor listo para usar en servidor mediante `@google/genai`.
- **Interfaz visual, cromática y personalizable**:
  - Modo oscuro y modo claro con **6 paletas cromáticas duales** (*Aurora Índigo*, *Selva Esmeralda*, *Solsticio Ámbar*, *Coral Estudio*, *Orquídea Violeta* y *Océano Turquesa*).
  - Fondo ambiental configurable, estilo de mensajes (*Burbujas* o *Documento*), densidad (*Compacto*, *Normal*, *Amplio*) y escala tipográfica (`14px`, `15px`, `16px`).
  - Renderizado Markdown con bloques de código copiables y soporte para adjuntar archivos de texto o código al chat.
- **Comandos de voz y Escenario Visual de Voz**:
  - Dictado por voz mediante **Web Speech API**, medidor de espectro de audio en tiempo real (`AudioContext`) y lectura de respuestas por voz (`speechSynthesis`).
  - Modal inmersivo (**Escenario Visual de Voz**) con orbe reactivo y accesos rápidos.
- **Sistema de plugins con comandos `/`**:
  - **Integrados**: `/calc`, `/nota`, `/fetch`, `/codigo`, `/resumir` y `/ahora`.
  - **Creador de plugins personalizados**: crea herramientas basadas en plantillas de prompt (`{{input}}`, `{{date}}`, `{{notes}}`), Webhooks HTTP (`GET`/`POST`) o transformaciones JavaScript locales, además de importar/exportar plugins en JSON.
- **Panel de control avanzado e historial**:
  - Métricas de conexiones verificadas, latencia media, gráfico de distribución por motor y barras de latencia por perfil.
  - Búsqueda y filtrado del historial por proveedor, fijado de hilos, exportación individual a Markdown (`.md`) e importación/exportación completa en JSON.
- **Diseño 100 % responsive**:
  - Adaptado a móviles, tabletas y escritorio con cajón de navegación móvil, tarjetas apiladas para el historial y controles táctiles accesibles.

---

## Stack tecnológico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion, Lucide React
- **Backend**: Node.js, Express, `@google/genai`, `tsx`
- **Persistencia**: Almacenamiento local en el navegador (`localStorage`) para perfiles de conexión, historial, plugins, notas y preferencias visuales.

---

## Instalación y puesta en marcha

### 1. Requisitos previos

- **Node.js** (v20 o superior recomendado)
- Opcional: **Ollama** ejecutándose en local (`http://localhost:11434`) o una URL de API compatible con **Hermes / OpenAI**.

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Copia `.env.example` a `.env` y configura las variables según tus necesidades:

```env
GEMINI_API_KEY="TU_CLAVE_DE_GEMINI"
APP_URL="http://localhost:3000"
```

> Si no configuras `GEMINI_API_KEY`, puedes seguir utilizando **Ollama** y **Hermes (API Externa)** sin limitaciones desde el Panel de control.

### 4. Ejecutar en desarrollo

```bash
npm run dev
```

La aplicación y el proxy Express estarán disponibles en `http://localhost:3000`.

### 5. Compilar y ejecutar en producción

```bash
npm run build
npm run start
```

### 6. Verificación de tipos

```bash
npm run lint
```

---

## Comandos de voz disponibles (español)

| Comando de voz | Acción |
| --- | --- |
| `Modo oscuro` / `Modo claro` | Cambia el tema visual |
| `Nueva conversación` / `Limpiar chat` | Crea un nuevo hilo de chat |
| `Cambiar a Ollama` / `Cambiar a Hermes` / `Cambiar a integrado` | Alterna el motor de IA activo |
| `Abrir conexiones` / `Panel de control` | Abre el panel de control e historial |
| `Abrir plugins` | Abre el gestor de plugins |
| `Abrir ajustes` / `Personalización` | Abre el estudio visual y de voz |
| `Volver al chat` | Regresa a la vista de chat |
| `Activar voz` / `Silenciar voz` | Activa o silencia la lectura automática |

---

## Plugins incluidos

| Comando | Tipo | Descripción |
| --- | --- | --- |
| `/calc <expresión>` | Local | Evalúa expresiones matemáticas y trigonometría sin consumir tokens |
| `/nota <texto \| listar \| completar N \| limpiar>` | Local | Gestiona notas y tareas persistentes en memoria local |
| `/fetch <url> [instrucción]` | HTTP Proxy | Consulta un endpoint HTTP y opcionalmente lo analiza con el modelo activo |
| `/codigo <código o duda>` | Prompt | Revisa código en busca de errores, mejoras de rendimiento y refactorización |
| `/resumir <texto>` | Prompt | Sintetiza textos largos en idea central, puntos clave y acciones |
| `/ahora [consulta]` | Local / Prompt | Inyecta fecha, hora, zona horaria y tus notas activas en la consulta |

---

## Endpoints del servidor (`server.ts`)

- `GET /api/health` — Estado del servidor y disponibilidad del motor integrado.
- `POST /api/connections/test` — Prueba conectividad, mide latencia y lista modelos disponibles en Ollama o Hermes.
- `POST /api/chat/builtin` — Streaming SSE con el motor integrado (`@google/genai`).
- `POST /api/chat/ollama` — Proxy de streaming NDJSON → SSE hacia Ollama.
- `POST /api/chat/hermes` — Proxy de streaming SSE compatible con OpenAI/Hermes.
- `POST /api/plugins/webhook` — Proxy seguro para ejecutar peticiones HTTP de plugins (`/fetch` y webhooks personalizados).

---

## Estructura del proyecto

```text
.
├── server.ts                       # Servidor Express, proxies de streaming y middleware de Vite
├── index.html                      # Documento HTML principal y carga tipográfica
├── package.json                    # Scripts y dependencias
├── .env.example                    # Plantilla de variables de entorno
└── src/
    ├── App.tsx                     # Estado global, navegación, temas y flujo de chat/voz
    ├── index.css                   # Tailwind CSS v4 y variables cromáticas
    ├── types/
    │   └── assistant.ts            # Definiciones de tipos TypeScript
    ├── hooks/
    │   └── useVoiceAssistant.ts    # Web Speech API, comandos de voz, espectro y TTS
    ├── lib/
    │   ├── chatClient.ts           # Cliente de streaming (Proxy y Directo) y test de conexión
    │   ├── plugins.ts              # Motor de ejecución de plugins integrados y personalizados
    │   └── storage.ts              # Persistencia en localStorage y paletas de color
    └── components/
        ├── AssistantOrb.tsx        # Orbe animado y Escenario Visual de Voz
        ├── ChatWorkspace.tsx       # Interfaz de chat, tarjetas de motor y compositor
        ├── ControlPanel.tsx        # Gestión de conexiones, métricas e historial
        ├── MarkdownRenderer.tsx    # Renderizador Markdown con bloques de código copiables
        ├── PersonalizationPanel.tsx# Estudio de paletas, tipografía y configuración de voz
        ├── PluginManager.tsx       # Catálogo, constructor de plugins y notas locales
        └── VisualAssets.tsx        # Emblemas SVG, gráficos de distribución y recursos visuales
```
