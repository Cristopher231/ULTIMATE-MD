# APIs externas y comportamiento

ULTIMATE-MD usa APIs reales. Si una clave falta, está vencida, no tiene cuota o el proveedor rechaza la petición, el bot devuelve un error explícito. **No hay respuestas, descargas ni imágenes simuladas.**

Todas las claves viven en `.env`. Nunca se imprimen en los menús públicos ni se envían a otros chats. El código no contiene claves quemadas.

---

## IA de texto y visión

El orden de respaldo para texto es:

1. Gemini (`GEMINI_API_KEY`)
2. Groq (`GROQ_API_KEY`)
3. OpenRouter (`OPENROUTER_API_KEY`)
4. OpenAI (`OPENAI_API_KEY`)
5. GitHub Models (`GITHUB_TOKEN`)
6. Blackbox compatible (`BLACKBOX_API_KEY` + `BLACKBOX_BASE_URL` + `BLACKBOX_MODEL`)

Para visión solo se usan Gemini, Groq, OpenRouter y OpenAI. Se acepta una imagen citada o una imagen enviada junto al comando; el bot la descarga, valida el MIME y el tamaño (`MAX_AI_IMAGE_MB`) y la envía al proveedor. Si un proveedor falla, el bot intenta el siguiente y conserva el detalle de cada error para mostrarlo si todos fallan.

### Google Gemini (texto y visión)

- **Endpoint:** `POST https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent`
- **Autenticación:** cabecera `x-goog-api-key: ${GEMINI_API_KEY}`. La clave no se coloca en la URL.
- **Modelo de texto:** `gemini-2.5-flash` (`GEMINI_MODEL`).
- **Modelo de visión:** `gemini-2.5-flash` (`GEMINI_VISION_MODEL`).
- **Cuerpo:** `contents`, `systemInstruction`, `generationConfig.maxOutputTokens`, `temperature`.
- **Visión:** se añade un `inline_data` con `mime_type` y la imagen en base64 dentro de los `parts`.
- **Respuesta esperada:** `candidates[0].content.parts[].text`.

### Groq (texto y visión)

- **Endpoint:** `POST https://api.groq.com/openai/v1/chat/completions` (`GROQ_BASE_URL`).
- **Autenticación:** `Authorization: Bearer ${GROQ_API_KEY}`.
- **Modelo de texto:** `qwen/qwen3.8-27b` (`GROQ_MODEL`).
- **Modelo de visión:** `qwen/qwen3.8-27b` (`GROQ_VISION_MODEL`).
- **Cuerpo:** formato OpenAI Chat Completions con `model`, `messages`, `max_tokens`, `temperature`.
- **Visión:** mensaje con `content` en partes `text` e `image_url` usando un data URL base64.

### OpenRouter (texto y visión)

- **Endpoint:** `POST https://openrouter.ai/api/v1/chat/completions`.
- **Autenticación:** `Authorization: Bearer ${OPENROUTER_API_KEY}`.
- **Modelo de texto:** `openai/gpt-4o-mini` (`OPENROUTER_MODEL`).
- **Modelo de visión:** `openai/gpt-4o-mini` (`OPENROUTER_VISION_MODEL`).
- **Cabeceras adicionales:** `HTTP-Referer` y `X-Title`.
- **Visión:** mismo formato de partes `text` + `image_url` que OpenAI.

### OpenAI y endpoints compatibles

- **Endpoint:** `POST {OPENAI_BASE_URL}/chat/completions`.
- **Valor por defecto:** `https://api.openai.com/v1`.
- **Modelo de texto:** `gpt-4o-mini` (`OPENAI_MODEL`).
- **Modelo de visión:** `gpt-4o-mini` (`OPENAI_VISION_MODEL`).
- **Autenticación:** `Authorization: Bearer ${OPENAI_API_KEY}`.
- **Cuerpo:** `model`, `messages`, `max_tokens`, `temperature`.
- **Timeout:** 90 segundos para texto y 120 segundos para visión.
- **Límite de entrada:** `MAX_AI_INPUT` (4000 caracteres por defecto).
- **Límite de imagen citada:** `MAX_AI_IMAGE_MB` (8 MB por defecto).

El mismo cliente se usa para Groq, GitHub Models, OpenRouter y proveedores compatibles con Blackbox. Solo cambian la base URL, la clave y el modelo.

### GitHub Models

- **Endpoint:** `POST {COPILOT_BASE_URL}/chat/completions`.
- **Valor por defecto:** `https://models.inference.ai.azure.com`.
- **Autenticación:** `Authorization: Bearer ${GITHUB_TOKEN}`.
- **Modelo por defecto:** `gpt-4o-mini`.
- Solo texto; no se usa para visión ni imágenes.

### Blackbox u otro proveedor compatible

- **Endpoint:** `POST {BLACKBOX_BASE_URL}/chat/completions`.
- **Autenticación:** `Authorization: Bearer ${BLACKBOX_API_KEY}`.
- **Modelo:** `BLACKBOX_MODEL`.
- Solo texto.

El endpoint debe ser compatible con el formato de OpenAI Chat Completions. Si tu proveedor usa otro formato, no funcionará con este cliente.

### Errores de texto

| Código | Significado |
|---|---|
| `AI_NOT_CONFIGURED` | Falta la clave, la URL o el modelo del proveedor solicitado. |
| `AI_INPUT` | Texto vacío, superior a `MAX_AI_INPUT` o imagen no válida. |
| `AI_EMPTY` | El proveedor respondió sin texto. |
| `AI_AUTH` | Clave inválida, vencida o sin permisos (HTTP 401/403). |
| `AI_QUOTA` | Cuota agotada o límite de frecuencia (HTTP 429). |
| `AI_TIMEOUT` | El proveedor no respondió a tiempo. |
| `AI_PROVIDER_ERROR` | Error HTTP o de red. Incluye estado y detalle cuando están disponibles. |
| `AI_PROVIDER` | Proveedor desconocido, no soportado o sin la capacidad solicitada. |

---

## Generación de imágenes

`#genimg` (y sus alias) usa este orden:

1. Gemini Images (`GEMINI_IMAGE_MODEL`).
2. OpenAI Images (`OPENAI_IMAGE_MODEL`) si Gemini falla y existe `OPENAI_API_KEY`.

### Gemini 2.5 Flash Image (Nano Banana)

- **Endpoint:** `POST https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_IMAGE_MODEL}:generateContent`
- **Modelo por defecto:** `gemini-2.5-flash-image`
- **Autenticación:** cabecera `x-goog-api-key: ${GEMINI_API_KEY}`.
- **Cuerpo:**

```json
{
  "contents": [{ "role": "user", "parts": [{ "text": "descripción de la imagen" }] }],
  "generationConfig": { "responseModalities": ["TEXT", "IMAGE"] }
}
```

- **Respuesta esperada:** `candidates[0].content.parts[]` con un `inlineData.data` en base64 y `inlineData.mimeType`.
- **Timeout:** 180 segundos
- **Tamaño máximo de respuesta aceptado:** 30 MB

`GEMINI_IMAGE_MODEL` es configurable para usar otro modelo de imagen de la misma API sin modificar el código. El bot no inventa parámetros: envía `responseModalities` y lee `inlineData`. Si el modelo o la cuenta no tienen acceso, se muestra el error del proveedor.

Si Gemini bloquea la generación, el bot muestra el `blockReason` cuando la API lo entrega. Si Gemini responde solo con texto (por ejemplo, una negativa), el bot muestra ese texto como detalle del error en lugar de fingir una imagen.

### OpenAI Images

- **Endpoint:** `POST {OPENAI_BASE_URL}/images/generations`
- **Modelo por defecto:** `gpt-image-1` (`OPENAI_IMAGE_MODEL`)
- **Autenticación:** `Authorization: Bearer ${OPENAI_API_KEY}`
- **Cuerpo:** `model`, `prompt`, `n: 1`, `size: "1024x1024"`. Se añade `response_format: "b64_json"` solo en modelos que lo aceptan (por ejemplo DALL·E); `gpt-image-1` siempre devuelve base64.
- **Timeout:** 180 segundos
- **Respuesta esperada:** `data[0].b64_json` o `data[0].url`

Si el endpoint devuelve una URL, el bot la descarga y valida el tamaño. Si no devuelve ninguna de las dos formas, devuelve error.

### Errores de imagen

| Código | Significado |
|---|---|
| `AI_NOT_CONFIGURED` | No hay `GEMINI_API_KEY` ni `OPENAI_API_KEY`, o falta la clave del proveedor forzado. |
| `AI_INPUT` | Prompt vacío o demasiado largo. |
| `AI_EMPTY` | El proveedor no devolvió datos de imagen. |
| `AI_AUTH` | Clave inválida o sin permisos. |
| `AI_QUOTA` | Cuota agotada. En el plan gratuito de Gemini Images puede aparecer `limit: 0`; requiere facturación o cuota. |
| `AI_TIMEOUT` | El proveedor no respondió a tiempo. |
| `AI_PROVIDER_ERROR` | Error HTTP, cuota, permisos o red. Incluye el detalle del proveedor. |
| `AI_PROVIDER` | Proveedor de imágenes no soportado. |

---

## Otras APIs y servicios

### remove.bg

- **Endpoint:** `POST https://api.remove.bg/v1.0/removebg`
- **Autenticación:** cabecera `X-Api-Key: ${REMOVEBG_API_KEY}`
- **Comando:** `#removebg` respondiendo a una imagen.
- **Formato:** `multipart/form-data` con la imagen.
- Devuelve un PNG con fondo transparente o un error con el detalle de remove.bg.

### Unsplash

- **Endpoint:** `GET https://api.unsplash.com/search/photos`
- **Autenticación:** `Authorization: Client-ID ${UNSPLASH_ACCESS_KEY}`
- **Uso:** `#imagen`.
- **Fallback:** si no hay clave o no hay resultados, se consulta Wikimedia Commons.

### Wikimedia Commons

- **Endpoint:** `GET https://commons.wikimedia.org/w/api.php`
- **Autenticación:** ninguna.
- **Uso:** `#imagen` sin clave de Unsplash.
- **Cabecera:** `User-Agent` identificando al bot.

### Spotify Web API

- **Token:** `POST https://accounts.spotify.com/api/token` con `grant_type=client_credentials`.
- **Búsqueda:** `GET https://api.spotify.com/v1/search`.
- **Variables:** `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`.
- **Uso:** `#spotify`.
- **Importante:** la API de Spotify no entrega streams completos. El bot solo muestra metadatos y, si existe, un preview de 30 segundos. No se evade DRM.

### lyrics.ovh

- **Sugerencias:** `GET https://api.lyrics.ovh/suggest/{búsqueda}`
- **Letra:** `GET https://api.lyrics.ovh/v1/{artista}/{título}`
- **Autenticación:** ninguna.
- **Uso:** `#lyrics`.
- La letra se recorta a 3200 caracteres por mensaje.

### tmpfiles.org

- **Endpoint:** `POST https://tmpfiles.org/api/v1/upload`
- **Autenticación:** ninguna.
- **Uso:** `#tourl` con un archivo respondido.
- Los archivos son temporales y dependen de las políticas de tmpfiles.org. No subas información privada.

### Pinterest

- **Uso:** `#pinterest`.
- El comando consulta la página pública de búsqueda de Pinterest y extrae una imagen pública. No usa una API oficial ni credenciales.

---

## yt-dlp y ffmpeg

No son APIs HTTP, pero son dependencias externas del sistema:

- **yt-dlp:** YouTube, TikTok, Instagram, Facebook, búsquedas y audio. El bot detecta `yt-dlp` en el `PATH`, o `python -m yt_dlp` / `python3 -m yt_dlp`.
- **ffmpeg:** stickers, conversiones, extracción de audio, filtros y miniaturas. El bot lo detecta en el `PATH` y muestra su estado en `#estado`.

Si faltan, las funciones afectadas devuelven un error de herramienta faltante. No se simulan descargas ni conversiones.

### Variables opcionales

- `YTDLP_PATH`: ruta explícita al ejecutable de yt-dlp.
- `FONT_PATH`: fuente para `drawtext` en filtros de imagen/video.
- `MAX_DOWNLOAD_MB`: límite de tamaño para descargas y archivos.
- `MAX_AI_IMAGE_MB`: límite de tamaño para imágenes citadas enviadas a visión.

---

## Límites y buenas prácticas

- `MAX_AI_INPUT` limita el texto enviado a los proveedores de IA.
- `MAX_AI_IMAGE_MB` limita las imágenes citadas enviadas a visión.
- Los comandos de IA tienen cooldowns para evitar abuso y costos accidentales.
- Las claves se leen una sola vez al arrancar; después de cambiar `.env`, reinicia con `#restart` o `bash start.sh`.
- Revisa el saldo y las cuotas de tus proveedores. Un error 429 o 402 se muestra tal cual, con el detalle disponible.
- No publiques claves en issues, capturas, logs ni repositorios.
- Si usas un proxy o endpoint compatible, verifica que respete el formato de OpenAI o Gemini según corresponda.
