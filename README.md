# ULTIMATE-MD

Bot modular de WhatsApp Multi-Device construido con **Baileys 7**, **Node.js** y **SQLite**. Está pensado para ejecutarse en **Termux (Android)**, Linux, macOS o Windows, con una base de datos persistente, comandos de grupo, economía, juegos, descargas, stickers, bromas e inteligencia artificial real.

> Este repositorio contiene **155 comandos públicos**. La lista completa y siempre actualizada también está disponible dentro de WhatsApp con `#menu`, `#menu2`, `#allmenu` y `#help <comando>`.

---

## Características

- **Baileys 7.0.1** con soporte Multi-Device y conexión por QR o código de pareo.
- **SQLite nativo** mediante `node:sqlite` (sin módulos nativos de terceros).
- **Comandos públicos**: menús, descargas, stickers, administración de grupos, economía/RPG, juegos, IA, propietario y bromas.
- **IA real** con OpenAI, Gemini, GitHub Models, OpenRouter o un proveedor compatible con Blackbox.
- **Imágenes con IA** mediante OpenAI Images o Gemini 2.5 Flash Image (Nano Banana).
- **Descargas** con `yt-dlp` y procesamiento multimedia con `ffmpeg`.
- **Formato móvil primero**: respuestas limpias, sin cajas de doble línea que se desalinean en Android.
- **Persistencia**: usuarios, propietarios, grupos, economía, advertencias, silencios, bromas, estadísticas y configuración.
- **Seguridad**: propietario principal y secundarios, bloqueos, listas especiales, cooldowns y límites de uso.- **Sin resultados falsos**: si falta una API, una clave o una herramienta del sistema, el bot devuelve un error explícito.

---

## Requisitos

| Requisito | Versión / notas |
|---|---|
| Node.js | **>= 22.13.0** (`node:sqlite` sin banderas; evita 23.0–23.3) |
| npm | Incluido con Node.js |
| Git | Necesario para clonar y para `#update` |
| ffmpeg | Recomendado: stickers, conversiones y edición |
| yt-dlp | Recomendado: YouTube, TikTok, Instagram, Facebook y audio |
| Sistema | Termux, Linux, macOS o Windows |

El bot **no** usa `sharp`, `canvas`, `puppeteer` ni `fluent-ffmpeg`. En Termux no se compilan módulos nativos para el núcleo del bot.

---

## Instalación rápida

### Termux (Android)

```bash
pkg update
pkg upgrade
pkg install nodejs-lts ffmpeg python git
pip install -U yt-dlp

git clone https://github.com/TU-USUARIO/ULTIMATE-MD.git
cd ULTIMATE-MD
bash install.sh
npm run setup
bash start.sh
```

Si `nodejs-lts` no está disponible en tu repositorio de Termux, usa `pkg install nodejs`. Verifica con:

```bash
node -v
```

Debe ser **22.13.0 o superior**. Las versiones 22.5–22.12 tienen `node:sqlite` detrás de `--experimental-sqlite`; este bot no usa esa bandera.

### Linux (Debian/Ubuntu)

```bash
sudo apt update
sudo apt install nodejs npm ffmpeg python3 python3-pip git
python3 -m pip install --user -U yt-dlp

git clone https://github.com/TU-USUARIO/ULTIMATE-MD.git
cd ULTIMATE-MD
bash install.sh
npm run setup
bash start.sh
```

Si la versión de Node.js de tu distribución es anterior a 22.13, instala una versión reciente con [nvm](https://github.com/nvm-sh/nvm) o NodeSource.

### macOS

```bash
brew install node ffmpeg git yt-dlp
git clone https://github.com/TU-USUARIO/ULTIMATE-MD.git
cd ULTIMATE-MD
bash install.sh
npm run setup
bash start.sh
```

### Windows (PowerShell)

```powershell
git clone https://github.com/TU-USUARIO/ULTIMATE-MD.git
cd ULTIMATE-MD
npm install
Copy-Item .env.example .env
npm run setup
npm start
```

Instala `ffmpeg` y `yt-dlp` desde sus sitios oficiales o con `winget`/Chocolatey si quieres usar stickers y descargas.

### Instalador opcional

`install.sh` comprueba Node.js, instala dependencias npm, crea `.env` si falta y ejecuta las verificaciones:

```bash
bash install.sh                 # instala npm y prepara .env
bash install.sh --auto-deps     # intenta instalar Node, ffmpeg, git y yt-dlp
bash install.sh --skip-check    # omite npm run check
```

---

## Configuración

Copia `.env.example` a `.env` y completa tus datos. También puedes usar el asistente interactivo:

```bash
npm run setup
```

### Variables principales

| Variable | Descripción |
|---|---|
| `OWNER_NUMBER` | Número del propietario principal, solo dígitos con código de país. No tiene que ser el número conectado al bot. |
| `OWNER_NUMBERS` | Propietarios secundarios separados por coma. |
| `LINK_METHOD` | `qr` o `pairing`. |
| `BOT_NUMBER` | Número que se conectará al bot; solo se usa con `LINK_METHOD=pairing`. |
| `BOT_NAME` | Nombre visible en menús y respuestas. |
| `DEFAULT_PREFIX` | Prefijo principal, por defecto `#`. |
| `PREFIXES` | Prefijos aceptados, por defecto `.,#,!,/`. |
| `DATA_DIR` | Carpeta opcional para datos persistentes. |
| `ULTIMATE_DB_PATH` | Ruta opcional de la base SQLite. |
| `COMMAND_COOLDOWN_MS` | Cooldown general para usuarios normales. |
| `MAX_DOWNLOAD_MB` | Tamaño máximo de descargas y archivos. |
| `MAX_AI_INPUT` | Caracteres máximos enviados a la IA. |
| `MAX_AI_IMAGE_MB` | Tamaño máximo de una imagen citada enviada a visión (8 MB por defecto). |
| `LOG_LEVEL` | `trace`, `debug`, `info`, `warn`, `error` o `fatal`. |
| `ENABLE_EVAL` | Habilita `#eval` con confirmación. Déjalo en `false` salvo que sepas lo que haces. |
| `REPO_URL` | URL del repositorio mostrada por `#script`. |
| `UPDATE_REMOTE` | Remoto Git usado por `#update` (`origin` por defecto). |

### Variables de IA

| Variable | Uso |
|---|---|
| `GEMINI_API_KEY` | Texto, visión e imágenes con Google AI Studio / Gemini. |
| `GEMINI_MODEL` | Modelo de texto; por defecto `gemini-2.5-flash`. |
| `GEMINI_VISION_MODEL` | Modelo para imágenes citadas; por defecto `gemini-2.5-flash`. |
| `GEMINI_IMAGE_MODEL` | Modelo de imagen; por defecto `gemini-2.5-flash-image` (Nano Banana). |
| `GROQ_API_KEY` | Texto y visión con Groq. |
| `GROQ_BASE_URL` | Base compatible con OpenAI de Groq. |
| `GROQ_MODEL` | Modelo de texto; por defecto `qwen/qwen3.8-27b`. |
| `GROQ_VISION_MODEL` | Modelo de visión; por defecto `qwen/qwen3.8-27b`. |
| `OPENROUTER_API_KEY` | Texto y visión con OpenRouter. |
| `OPENROUTER_MODEL` | Modelo de texto; por defecto `openai/gpt-4o-mini`. |
| `OPENROUTER_VISION_MODEL` | Modelo de visión; por defecto `openai/gpt-4o-mini`. |
| `OPENAI_API_KEY` | Texto, visión e imágenes con OpenAI o un endpoint compatible. |
| `OPENAI_BASE_URL` | Base compatible con OpenAI; por defecto `https://api.openai.com/v1`. |
| `OPENAI_MODEL` | Modelo de texto; por defecto `gpt-4o-mini`. |
| `OPENAI_VISION_MODEL` | Modelo de visión; por defecto `gpt-4o-mini`. |
| `OPENAI_IMAGE_MODEL` | Modelo de imagen; por defecto `gpt-image-1`. |
| `GITHUB_TOKEN` | GitHub Models para texto (proveedor opcional). |
| `COPILOT_BASE_URL` | Endpoint de GitHub Models. |
| `COPILOT_MODEL` | Modelo de GitHub Models. |
| `BLACKBOX_API_KEY` | Clave de un proveedor compatible con Blackbox (opcional). |
| `BLACKBOX_BASE_URL` | Base URL del proveedor compatible. |
| `BLACKBOX_MODEL` | Modelo del proveedor compatible. |

Las claves se leen **solo** de `.env`. No hay claves escritas en el código ni en los menús.

### Otras variables

| Variable | Uso |
|---|---|
| `REMOVEBG_API_KEY` | Quitar fondos con `#removebg`. |
| `UNSPLASH_ACCESS_KEY` | Búsqueda de imágenes en Unsplash; sin clave se usa Wikimedia Commons. |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | Metadatos y previews de Spotify. Spotify no permite descargar streams completos por su API. |
| `FONT_PATH` | Fuente para `drawtext` en filtros de imagen/video. |
| `DONATE_TEXT` / `DONATE_LINK` | Texto y enlace de `#donar`. |

> **Nunca** subas `.env`, `session/`, `database/*.db`, `logs/` ni `backups/` a GitHub. El archivo `.gitignore` ya los excluye.

---

## Vincular WhatsApp

1. Ejecuta `bash start.sh` (o `npm start`).
2. Si `LINK_METHOD=qr`, escanea el QR desde **WhatsApp → Dispositivos vinculados**.
3. Si `LINK_METHOD=pairing`, el bot mostrará un código de 8 dígitos. Introdúcelo en **WhatsApp → Dispositivos vinculados → Vincular con número de teléfono**.
4. La sesión se guarda en `session/`. No compartas esa carpeta.

Para reiniciar el proceso usa `#restart`. El bot sale con código `75` y `start.sh` lo vuelve a iniciar. El comando `#shutdown` detiene el proceso de forma limpia.

---

## Comandos

Los comandos de grupo pueden ejecutarse desde el DM del propietario indicando el JID del grupo como primer argumento, por ejemplo:

```text
#kick 120363000000000000@g.us 5212345678901
```

Los comandos marcados como **solo propietario** requieren un número autorizado. Los comandos de administración también requieren que el bot sea administrador cuando corresponda.

### Menú y utilidades

| Comando | Alias | Descripción |
|---|---|---|
| `#menu` | menú | Menú principal por categorías. |
| `#menu2` | menuextendido | Menú extendido con ejemplos. |
| `#allmenu` | menucompleto | Todos los comandos con descripción y uso. |
| `#help` | comandos, ayuda | Ayuda general o de un comando concreto. |
| `#ping` | pong, latencia | Comprueba si el bot responde. |
| `#estado` | status, info | Estado, RAM, base de datos y servicios. |
| `#botinfo` | bot, acerca | Información técnica y versión real de Baileys. |
| `#runtime` | uptime | Tiempo activo del proceso. |
| `#speed` | velocidad | Latencia interna del manejador. |
| `#owner` | dueño, dueno, propietario | Propietarios autorizados. |
| `#grupos` | groups, listagrupos | Grupos donde está el bot (solo propietario). |
| `#script` | repo, github | Enlace del repositorio. |
| `#donar` | donate, apoyar | Información de apoyo al proyecto. |
| `#reportar` | report, reporte | Envía un reporte privado al propietario principal. |

### Descargas

| Comando | Alias | Descripción |
|---|---|---|
| `#play` | musica, música | Busca y descarga audio de YouTube con yt-dlp. |
| `#ytmp3` | ytaudio | Descarga el audio de un vídeo de YouTube. |
| `#ytmp4` | ytvideo | Descarga un vídeo de YouTube. |
| `#tiktok` | tt | Descarga un vídeo público de TikTok. |
| `#ig` | instagram | Descarga un vídeo público de Instagram (puede requerir cookies). |
| `#fb` | facebook | Descarga un vídeo público de Facebook. |
| `#video` | vdl | Descarga un vídeo desde un enlace directo. |
| `#audio` | mp3 | Extrae audio de un enlace o de un vídeo respondido. |
| `#imagen` | img, image | Busca una imagen en Unsplash o Wikimedia Commons. |
| `#pinterest` | pin | Busca una imagen pública en Pinterest o extrae la de un pin. |
| `#spotify` | sp | Busca una canción; envía preview si está disponible. |
| `#lyrics` | letra, letras | Busca la letra de una canción con lyrics.ovh. |
| `#tourl` | upload, url | Sube un archivo respondido a tmpfiles.org y devuelve el enlace. |

### Stickers y edición

| Comando | Alias | Descripción |
|---|---|---|
| `#sticker` | s, stiker, figu | Convierte imagen, GIF o vídeo corto en sticker. |
| `#take` | steal | Cambia nombre y autor de un sticker. |
| `#toimg` | toimage | Convierte un sticker en PNG. |
| `#tovideo` | tomp4 | Convierte un sticker animado en MP4. |
| `#togif` | togifsticker | Convierte un sticker animado o vídeo en GIF. |
| `#tomp3` | tomp3audio | Extrae audio a MP3. |
| `#wm` | marca, watermark | Añade una marca de agua. |
| `#attp` | attpsticker | Sticker animado con texto. |
| `#ttp` | textsticker | Sticker estático con texto. |
| `#emojimix` | mixemoji | Combina dos emojis. |
| `#smeme` | meme | Añade texto superior e inferior. |
| `#circle` | circular | Recorta en círculo. |
| `#crop` | recortar | Recorta al centro en cuadrado. |
| `#removebg` | sinfondo | Quita el fondo con remove.bg. |
| `#blur` | desenfoque | Aplica desenfoque. |
| `#wanted` | buscado | Póster estilo WANTED. |
| `#triggered` | disparado | Efecto exagerado. |
| `#jail` | carcel, cárcel | Añade barras de prisión. |
| `#gay` | arcoiris | Efecto de colores arcoíris. |
| `#wasted` | eliminado | Efecto WASTED en blanco y negro. |

### Grupos

| Comando | Alias | Descripción |
|---|---|---|
| `#kick` | expulsar, ban, echar | Expulsa a uno o varios miembros. |
| `#add` | agregar, añadir | Añade un número al grupo. |
| `#promote` | promover, admin | Da administración. |
| `#demote` | quitaradmin, degradar | Quita administración. |
| `#grupo` | group | Abre, cierra o muestra información. |
| `#tagall` | todos, mencionartodos | Menciona a todos con un mensaje. |
| `#invocar` | invocartodos | Invoca a todos los miembros. |
| `#hidetag` | tag | Mensaje sin menciones visibles. |
| `#link` | enlace, invitelink | Obtiene el enlace de invitación. |
| `#resetlink` | nuevolink, restablecerlink | Revoca y genera un enlace nuevo. |
| `#revoke` | revocarlink | Revoca el enlace. |
| `#antilink` | antienlace | Elimina enlaces de no administradores. |
| `#welcome` | bienvenida | Mensaje de entrada. |
| `#goodbye` | despedida | Mensaje de salida. |
| `#antispam` | — | Silencia temporalmente a quien escribe demasiado rápido. |
| `#antifake` | — | Avisa de números con formato sospechoso. |
| `#delete` | del, borrar | Borra el mensaje respondido. |
| `#warn` | advertir, aviso | Añade advertencia; a las 3 intenta expulsar. |
| `#unwarn` | quitaraviso, perdonar | Quita advertencias. |
| `#warnings` | advertencias, avisos | Consulta advertencias. |
| `#mute` | silenciar | Silencia a un usuario temporalmente. |
| `#unmute` | desilenciar | Quita el silencio. |
| `#poll` | encuesta, votacion | Crea una encuesta. |
| `#setname` | setnombre, nombregrupo | Cambia el nombre del grupo. |
| `#setdesc` | setdescripcion, descgrupo | Cambia la descripción. |
| `#setppgc` | setfotogrupo, fotogrupo | Cambia la foto del grupo. |
| `#admins` | administradores | Lista administradores. |
| `#infogrupo` | grupinfo | Información y ajustes del grupo. |

### Economía y RPG

| Comando | Alias | Descripción |
|---|---|---|
| `#reg` | registrar, registro, register | Crea la cuenta y recibe bono inicial. |
| `#perfil` | profile, cuenta | Perfil económico. |
| `#balance` | bal, saldo, coins | Saldo y banco. |
| `#daily` | diario, diaria | Recompensa diaria. |
| `#work` | trabajar, trabajo | Trabaja cada hora. |
| `#minar` | mineria, mine | Mina cada 45 minutos. |
| `#claim` | reclamar, bono | Recompensa cada hora. |
| `#levelup` | subirnivel, reclamarnivel | Reclama la recompensa de nivel. |
| `#top` | ranking | Usuarios más ricos. |
| `#lb` | leaderboard | Alias del ranking. |
| `#transfer` | transferir, pagar | Transfiere monedas con comisión del 2 %. |
| `#deposit` | depositar, banco | Guarda monedas en el banco. |
| `#withdraw` | retirar, retiro | Retira del banco. |
| `#shop` | tienda, store | Objetos disponibles. |
| `#buy` | comprar | Compra un objeto. |
| `#sell` | vender | Vende un objeto. |
| `#rob` | robar, atraco | Intento de robo con riesgo y espera. |
| `#crime` | crimen, delito | Delito virtual arriesgado. |
| `#slut` | trabajonocturno | Trabajo nocturno ficticio, sin contenido explícito. |

### Juegos

| Comando | Alias | Descripción |
|---|---|---|
| `#casino` | apostar | Apuesta 50/50 con multiplicador 1.9. |
| `#slots` | tragaperras, maquina | Máquina tragaperras virtual. |
| `#dice` | dado, dados | Apuesta a que saldrá 4, 5 o 6. |
| `#ttt` | tresenraya, gato | Tres en raya contra el bot. |
| `#math` | matematica, calcular | Resuelve una operación. |
| `#quiz` | pregunta | Cultura general. |
| `#trivia` | trivial | Pregunta de trivia. |
| `#adivina` | adivinar, numero | Adivina un número entre 1 y 100. |
| `#piedrapapelotijera` | ppt, rps | Piedra, papel o tijera. |

### Inteligencia artificial

| Comando | Alias | Descripción |
|---|---|---|
| `#ia` | gpt, chatgpt, ai, asistente, chat | Pregunta a la IA por defecto y analiza imágenes citadas. |
| `#gem` | gemini, googleai | Fuerza Google Gemini y analiza imágenes citadas. |
| `#groq` | llama, qwen | Fuerza Groq y analiza imágenes citadas. |
| `#masiv` | openrouter, or | Fuerza OpenRouter y analiza imágenes citadas. |
| `#genimg` | dalle, dall-e, imagine, imagina, nanobanana, nano, banana, geminiimg, geminiimagen, imagegen | Genera una imagen con Gemini u OpenAI y respaldo automático. |
| `#resumir` | resume, summary | Resume un texto. |
| `#traducir` | translate, traduccion | Traduce a otro idioma. |
| `#corregir` | corrige, ortografia | Corrige ortografía y gramática. |
| `#codigo` | code, programar | Ayuda con código. |

`#copilot` y `#blackbox` siguen disponibles como proveedores opcionales, pero no aparecen en el menú. Si un proveedor falla, el bot intenta el siguiente y avisa cuando la respuesta vino de un respaldo. No se simulan respuestas ni imágenes.

### Propietario

| Comando | Alias | Descripción |
|---|---|---|
| `#cmdmenu` | menuowner, ownermenu | Menú exclusivo de propietario. |
| `#cmdon` | habilitarcomando, enable | Activa un comando desactivado. |
| `#cmdoff` | cmdof, deshabilitarcomando, disable | Desactiva un comando globalmente. |
| `#restart` | reiniciar | Reinicia mediante `start.sh`. |
| `#update` | actualizar | Actualiza desde Git, verifica y revierte si falla. |
| `#banuser` | banear, prohibir | Bloqueo interno del bot. |
| `#unbanuser` | desbanear, perdonaruser | Quita el bloqueo interno. |
| `#join` | unirme, entrargrupo | Entra a un grupo por enlace. |
| `#leave` | salirgrupo, salir | Sale de un grupo. |
| `#broadcast` | difundir, anuncio | Anuncio a grupos conocidos. |
| `#eval` | evaluate | JavaScript de diagnóstico, desactivado por defecto. |
| `#setprefix` | prefijo | Cambia el prefijo principal. |
| `#addowner` | añadirowner, agregarowner | Añade propietario secundario. |
| `#delowner` | quitarowner, eliminarowner | Quita propietario secundario. |
| `#owners` | propietarios, listowners | Lista propietarios. |
| `#block` | bloquear | Bloquea en WhatsApp y en el bot. |
| `#unblock` | desbloquear | Desbloquea. |
| `#setnamebot` | setbotname, nombrobot | Cambia el nombre del bot. |
| `#setbiobot` | setbotbio, biobot | Cambia la bio de WhatsApp. |
| `#setppbot` | setbotpp, fotobot | Cambia la foto del bot. |
| `#backup` | respaldar, copia | Respaldo de la base de datos. |
| `#restore` | restaurar | Restaura un respaldo respondido. |
| `#logs` | log, registros | Últimas líneas del log. |
| `#stats` | estadisticas, metricas | Estadísticas completas. |
| `#maintenance` | mantenimiento | Activa mantenimiento. |
| `#maintenanceoff` | findemantenimiento | Desactiva mantenimiento. |
| `#shutdown` | apagar, detener | Apaga limpiamente. |

### Bromas

| Comando | Alias | Descripción |
|---|---|---|
| `#def` | marcar, vetar | Lista especial: el usuario solo recibe un mensaje al usar comandos. |
| `#undef` | desmarcar, quitarprank | Quita de la lista especial. |
| `#deflist` | listadef, especiales | Lista usuarios especiales. |
| `#eco` | repetir, lorito | Repite mensajes durante un tiempo limitado. |
| `#ecooff` | ecoofff, parareco | Detiene el eco. |
| `#fantasma` | invisible | Simula que el bot ignora a un usuario. |
| `#fantasmaoff` | fantasmaofff, pararfantasma | Desactiva el efecto. |
| `#falsaadmin` | fakeadmin, falsoadmin | Broma de nombramiento sin conceder permisos. |
| `#culpable` | acusar, culpablex | Acusaciones ficticias. |
| `#multa` | sancion, castigar | Sanción simbólica de monedas. |
| `#traductor_malo` | traductormalo, traduccionmal | Traducción inventada y humorística. |
| `#alerta_dramatica` | alertainversa, alertadrama | Alerta cómica ficticia. |
| `#pranklist` | bromas, listapranks | Bromas activas y caducidad. |
| `#resetpranks` | limpiarpranks, resetbromas | Elimina efectos de un usuario. |

---

## IA: proveedores y comportamiento

### Texto y visión

El bot elige el proveedor en este orden si existen claves:

1. Gemini (`GEMINI_API_KEY`)
2. Groq (`GROQ_API_KEY`)
3. OpenRouter (`OPENROUTER_API_KEY`)
4. OpenAI (`OPENAI_API_KEY`)
5. GitHub Models (`GITHUB_TOKEN`)
6. Blackbox compatible (`BLACKBOX_API_KEY` + `BLACKBOX_BASE_URL` + `BLACKBOX_MODEL`)

Si el proveedor elegido falla por clave, cuota, red o error HTTP, se intenta el siguiente automáticamente. `#ia` y sus alias usan el primero disponible. `#gem`, `#groq` y `#masiv` empiezan por su proveedor y, si falla, usan otro como respaldo; el mensaje indica cuándo ocurrió ese respaldo.

Para **visión**, cita una imagen (o sticker) o envíala junto al comando y usa `#ia`, `#gem`, `#groq` o `#masiv`, con o sin texto. Solo se usan proveedores con visión: Gemini, Groq, OpenRouter u OpenAI. La imagen se descarga desde WhatsApp, se valida contra `MAX_AI_IMAGE_MB` y se envía en formato JPEG, PNG, WEBP o GIF. Los comandos de resumen, traducción, corrección y código son solo texto.

### Imágenes

- `#genimg` genera imágenes con Gemini (`GEMINI_IMAGE_MODEL`) y, si falla, con OpenAI (`OPENAI_IMAGE_MODEL`).
- Los alias antiguos (`#dalle`, `#imagine`, `#nanobanana`, etc.) siguen funcionando y llaman a `#genimg`.
- `GEMINI_IMAGE_MODEL` permite cambiar el modelo de imagen de Gemini sin tocar código.
- `OPENAI_IMAGE_MODEL` permite cambiar el modelo de imágenes de OpenAI.

La generación de imágenes puede tardar entre 10 y 60 segundos. El bot muestra el estado de escritura mientras espera y nunca inventa una imagen si la API falla. Si Gemini devuelve cuota agotada (429) y no hay `OPENAI_API_KEY`, el error lo indica y sugiere habilitar cuota/facturación o configurar el respaldo.

### APIs externas usadas

| Servicio | Uso | Variable |
|---|---|---|
| Google Gemini | Texto, visión e imágenes | `GEMINI_API_KEY` |
| Groq | Texto y visión | `GROQ_API_KEY` |
| OpenRouter | Texto y visión | `OPENROUTER_API_KEY` |
| OpenAI | Texto, visión e imágenes | `OPENAI_API_KEY` |
| GitHub Models | Texto | `GITHUB_TOKEN` |
| Blackbox compatible | Texto | `BLACKBOX_API_KEY`, `BLACKBOX_BASE_URL`, `BLACKBOX_MODEL` |
| remove.bg | Quitar fondos | `REMOVEBG_API_KEY` |
| Unsplash | Búsqueda de imágenes | `UNSPLASH_ACCESS_KEY` |
| Wikimedia Commons | Imágenes sin clave | — |
| Spotify Web API | Metadatos y previews | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` |
| lyrics.ovh | Letras | — |
| tmpfiles.org | Subida temporal de archivos | — |

Consulta [docs/API.md](docs/API.md) para límites, endpoints y notas de configuración.

---

## Descargas y multimedia

- **YouTube, TikTok, Instagram, Facebook y audio**: usan `yt-dlp`. Algunos vídeos privados, con DRM o con restricciones regionales pueden fallar; el bot muestra el error real.
- **Spotify**: solo metadatos y previews de 30 segundos cuando la API los ofrece. No se descargan streams completos ni se evade DRM.
- **Stickers y conversiones**: requieren `ffmpeg`.
- **Tamaño máximo**: `MAX_DOWNLOAD_MB` (64 MB por defecto). Los archivos se guardan temporalmente en `temp/` y se limpian después.
- **Enlaces directos**: `#video` y `#audio` aceptan URLs directas; `#tourl` sube archivos respondidos a tmpfiles.org.

---

## Base de datos y persistencia

La base se crea en `database/ultimate.db` mediante `node:sqlite`. Las migraciones son automáticas y versionadas.

Se guardan, entre otros datos:

- Usuarios y sus JID alternativos (PN/LID).
- Propietarios principal y secundarios.
- Grupos y sus ajustes (bienvenida, antilink, antispam, antifake).
- Economía, inventario y transacciones.
- Advertencias, silencios, bloqueos y lista especial.
- Bromas activas y sus caducidades.
- Estadísticas e historial de comandos.
- Configuración del bot.

Para respaldar: `#backup` (envía el archivo al propietario) o `npm run backup`. Para restaurar: `#restore` respondiendo al respaldo.

No edites la base con el bot en ejecución. Cierra el proceso o usa los comandos de respaldo.

---

## Estructura del proyecto

```text
ULTIMATE-MD/
├─ src/
│  ├─ commands/        Comandos por categoría
│  ├─ handlers/        Entrada de mensajes, permisos y contexto
│  ├─ services/        IA, descargas, ffmpeg, respaldo, actualización
│  ├─ database/        SQLite, migraciones y consultas
│  ├─ lib/             Registro de comandos, formato, media y utilidades
│  ├─ utils/           Texto, JID, validación, fechas y números
│  ├─ config/          Variables de entorno y asistente inicial
│  └─ main.js          Arranque y conexión con Baileys
├─ scripts/            check, setup, backup y lista de comandos requeridos
├─ tests/              Pruebas con node:test
├─ docs/               Documentación de APIs
├─ install.sh          Instalador para Termux/Linux/macOS
├─ start.sh            Arranque con reinicio controlado
├─ .env.example        Plantilla de configuración
└─ package.json
```

---

## Pruebas y CI

```bash
npm run check   # sintaxis, configuración, SQLite y registro de comandos
npm test        # pruebas automatizadas con node:test
```

El proyecto incluye **49 pruebas** que cubren, entre otras cosas:

- La versión mínima de Node y `node:sqlite` sin banderas.
- Migraciones y operaciones de SQLite.
- Permisos, propietarios, bloqueos y JID reales.
- Prefijos, texto, validación y formato.
- Registro y categorías de comandos.
- Economía, moderación, bromas y estadísticas.
- Formato de respuestas y división de mensajes largos.
- Persistencia de sesiones internas y transiciones de estado.

El flujo de GitHub Actions en `.github/workflows/ci.yml` ejecuta `npm run check`, `npm test` y una validación de sintaxis de los scripts shell en Node.js 22 y 24.

---

## Publicar en GitHub

```bash
git init
git add .
git status --short          # confirma que .env, session/ y database/ NO aparecen
git commit -m "ULTIMATE-MD: bot de WhatsApp con Baileys 7 y SQLite"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/ULTIMATE-MD.git
git push -u origin main
```

Después:

1. Edita `REPO_URL` en `.env` con la URL real.
2. Activa GitHub Actions en el repositorio.
3. Clona el repositorio en Termux o en un servidor para ejecutar el bot.
4. Para actualizar desde el bot: `#update` y luego `#restart`.

GitHub Actions solo ejecuta pruebas; **no** mantiene el bot conectado a WhatsApp. Para uso continuo necesitas Termux, un VPS o un equipo encendido.

---

## Seguridad y privacidad

- Los menús muestran únicamente los comandos públicos del bot.
- El propietario se reconoce por JID real (`participant`, `senderPn`, `senderLid`), no por menciones ni por el nombre visible.
- Los comandos de grupo desde DM solo funcionan para propietarios y con un JID de grupo válido.
- `.env`, `session/`, `database/` y `temp/` están excluidos de Git.
- `#eval` está desactivado por defecto y requiere confirmación explícita si se habilita.
- No compartas tu sesión de WhatsApp: quien tenga `session/` puede controlar la cuenta vinculada.

---

## Solución de problemas

### `node:sqlite` no existe o pide `--experimental-sqlite`

Tu Node.js es anterior a 22.13.0 o estás en 23.0–23.3. Actualiza a Node 22.13+ o 24 LTS:

```bash
node -v
```

En Termux: `pkg install nodejs-lts`. En Linux: nvm o NodeSource.

### El bot no muestra el QR

- Verifica que no haya otra instancia usando `session/` (el bot usa un bloqueo de proceso).
- Revisa `logs/ultimate.log`.
- Borra `session/` solo si estás seguro de que quieres vincular de nuevo; deberás escanear otro QR.

### `ffmpeg` o `yt-dlp` no instalados

```bash
# Termux
pkg install ffmpeg python
pip install -U yt-dlp

# Debian/Ubuntu
sudo apt install ffmpeg python3-pip
python3 -m pip install --user -U yt-dlp
```

`#estado` muestra si están disponibles.

### Un comando de IA falla

Comprueba la variable de entorno correspondiente y que la clave tenga saldo/cuota. El error que muestra el bot proviene del proveedor; no se oculta.

### `#update` falla

- La instalación debe ser un repositorio Git.
- No debe haber cambios locales sin confirmar.
- El remoto configurado debe existir.
- Si la verificación falla, el bot intenta revertir al commit anterior.

### El bot se reinicia en bucle

`start.sh` solo reinicia con código `75`. Si el proceso termina con otro código, muestra el error y se detiene. Revisa `logs/ultimate.log`.

---

## Créditos y licencia

- Licencia **MIT**; consulta [LICENSE](LICENSE).
- Construido sobre [Baileys](https://github.com/WhiskeySockets/Baileys), Node.js y SQLite.
- Respeta las condiciones de uso de WhatsApp, YouTube, TikTok, Instagram, Spotify y de cada API externa.
- No uses el bot para spam, acoso, fraude ni para evadir límites de servicios de terceros.
