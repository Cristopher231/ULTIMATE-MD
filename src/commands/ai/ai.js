'use strict';

const ai = require('../../services/ai');
const { withTyping, requestText, sendChunks } = require('../../lib/commandHelpers');
const { getMediaType } = require('../../utils/text');

function usageError(message) {
  return Object.assign(new Error(message), { code: 'USAGE' });
}

function requirePrompt(ctx, instruction, { allowEmpty = false } = {}) {
  const text = requestText(ctx);
  if (!text && !allowEmpty) throw usageError(instruction);
  return text;
}

function currentMediaType(ctx) {
  return typeof ctx.getMediaType === 'function' ? ctx.getMediaType() : null;
}

function quotedMediaType(ctx) {
  const quoted = typeof ctx.getQuoted === 'function' ? ctx.getQuoted() : null;
  return quoted ? getMediaType(quoted.message) : null;
}

function imageType(ctx) {
  const current = currentMediaType(ctx);
  if (current === 'image' || current === 'sticker') return current;
  const quoted = quotedMediaType(ctx);
  return quoted === 'image' || quoted === 'sticker' ? quoted : null;
}

function hasImage(ctx) {
  return Boolean(imageType(ctx));
}

async function loadImage(ctx) {
  const type = imageType(ctx);
  if (!type) return null;

  let media = null;
  try {
    media = await ctx.downloadMedia();
  } catch (error) {
    throw Object.assign(
      new Error(`No pude descargar la imagen: ${error.message || 'error desconocido'}.`),
      { code: 'MEDIA' }
    );
  }
  if (!media || !media.buffer || !media.buffer.length) {
    throw Object.assign(new Error('No pude obtener los datos de la imagen.'), { code: 'MEDIA' });
  }
  return {
    buffer: media.buffer,
    mimetype: media.mimetype || (type === 'sticker' ? 'image/webp' : 'image/jpeg')
  };
}

async function textCommand(
  ctx,
  { provider = 'default', system = null, prompt, maxTokens = 900, vision = false }
) {
  const image = vision ? await loadImage(ctx) : null;
  await withTyping(ctx);
  const formatting =
    'Formatea la respuesta para WhatsApp: usa *negrita* con un solo asterisco, _cursiva_ y viñetas con •. No uses **doble asterisco**, encabezados Markdown ni tablas.';
  const result = await ai.generateTextDetailed(prompt, {
    provider,
    system: system ? `${system}\n\n${formatting}` : formatting,
    maxTokens,
    image
  });

  let answer = result.text;
  if (result.fallback) {
    const failed = ai.PROVIDERS[result.requested]?.label || result.requested;
    const used = ai.PROVIDERS[result.provider]?.label || result.provider;
    answer = `${answer}\n\n_⚠️ ${failed} no respondió. Respondió ${used} como respaldo automático._`;
  }
  await sendChunks(ctx, answer);
}

function askCommand(name, aliases, description, { provider = 'default', system = null, vision = true, menu = true } = {}) {
  return {
    name,
    aliases,
    category: 'ai',
    description,
    usage: `#${name} <mensaje>`,
    cooldown: 3000,
    menu,
    async execute(ctx) {
      const prompt = requirePrompt(
        ctx,
        `Escribe tu mensaje para ${name.toUpperCase()}. Ejemplo: ${ctx.usedPrefix}${name} Explícame la fotosíntesis.`,
        { allowEmpty: vision && hasImage(ctx) }
      );
      await textCommand(ctx, {
        provider,
        system:
          system ||
          'Eres un asistente útil del bot ULTIMATE-MD. Responde en español, de forma clara, honesta y sin inventar datos. Si no sabes algo, dilo.',
        prompt,
        vision
      });
    }
  };
}

const ia = askCommand(
  'ia',
  ['gpt', 'chatgpt', 'ai', 'asistente', 'chat'],
  'Pregunta a la IA por defecto (Gemini, Groq u OpenRouter). También analiza imágenes citadas.'
);

const gem = askCommand('gem', ['gemini', 'googleai'], 'Pregunta a Google Gemini. Analiza imágenes citadas.', {
  provider: 'gemini'
});

const groq = askCommand('groq', ['llama', 'qwen'], 'Pregunta a Groq. Analiza imágenes citadas.', {
  provider: 'groq'
});

const masiv = askCommand(
  'masiv',
  ['openrouter', 'or'],
  'Pregunta a OpenRouter. Analiza imágenes citadas.',
  { provider: 'openrouter' }
);

const copilot = askCommand(
  'copilot',
  ['githubai'],
  'Pregunta a GitHub Models (proveedor opcional, fuera del menú).',
  { provider: 'copilot', vision: false, menu: false }
);

const blackbox = askCommand(
  'blackbox',
  ['bb'],
  'Pregunta a un proveedor compatible con Blackbox (opcional, fuera del menú).',
  { provider: 'blackbox', vision: false, menu: false }
);

const genimg = {
  name: 'genimg',
  aliases: [
    'dalle',
    'dall-e',
    'imagine',
    'imagina',
    'nanobanana',
    'nano',
    'banana',
    'geminiimg',
    'geminiimagen',
    'imagegen'
  ],
  category: 'ai',
  description: 'Genera una imagen con Gemini o OpenAI y respaldo automático.',
  usage: '#genimg <descripción>',
  cooldown: 20000,
  async execute(ctx) {
    const prompt = requirePrompt(
      ctx,
      `Describe la imagen que quieres generar. Ejemplo: ${ctx.usedPrefix}genimg un gato astronauta en Marte.`
    );
    await withTyping(ctx);
    const image = await ai.generateImage(prompt);
    const label = ai.PROVIDERS[image.provider]?.label || image.provider;
    const note = image.fallback ? ' · respaldo automático' : '';
    const extension = /jpe?g/i.test(image.mimetype || '') ? 'jpg' : /webp/i.test(image.mimetype || '') ? 'webp' : 'png';
    await ctx.sendMedia(
      {
        buffer: image.buffer,
        type: 'image',
        mimetype: image.mimetype || 'image/png',
        fileName: `imagen-ia.${extension}`
      },
      `🎨 *IMAGEN GENERADA*\n\n▸ Prompt: ${prompt.slice(0, 500)}\n▸ Proveedor: ${label}${note}`
    );
  }
};

const resumir = {
  name: 'resumir',
  aliases: ['resume', 'summary'],
  category: 'ai',
  description: 'Resume un texto con la IA configurada.',
  usage: '#resumir <texto> (o responde a un texto)',
  cooldown: 4000,
  async execute(ctx) {
    const text = requirePrompt(ctx, 'Escribe o responde al texto que quieres resumir.');
    await textCommand(ctx, {
      system:
        'Resume el texto en español. Extrae las ideas principales, conserva datos y nombres relevantes, y no inventes información. Usa viñetas si ayuda.',
      prompt: text
    });
  }
};

const traducir = {
  name: 'traducir',
  aliases: ['translate', 'traduccion'],
  category: 'ai',
  description: 'Traduce un texto a otro idioma con la IA configurada.',
  usage: '#traducir <idioma> <texto>',
  cooldown: 4000,
  async execute(ctx) {
    const raw = requirePrompt(
      ctx,
      `Escribe el idioma y el texto. Ejemplo: ${ctx.usedPrefix}traducir inglés Hola, ¿cómo estás?`
    );
    const match = /^([^\s]+)\s+([\s\S]+)$/.exec(raw);
    const language = match ? match[1] : 'inglés';
    const text = match ? match[2] : raw;
    await textCommand(ctx, {
      system:
        'Eres un traductor profesional. Traduce fielmente el texto al idioma solicitado. Devuelve solo la traducción, sin explicaciones ni texto adicional. Si el idioma no es claro, indícalo.',
      prompt: `Idioma de destino: ${language}\n\nTexto:\n${text}`
    });
  }
};

const corregir = {
  name: 'corregir',
  aliases: ['corrige', 'ortografia'],
  category: 'ai',
  description: 'Corrige la ortografía y gramática de un texto.',
  usage: '#corregir <texto>',
  cooldown: 4000,
  async execute(ctx) {
    const text = requirePrompt(ctx, 'Escribe o responde al texto que quieres corregir.');
    await textCommand(ctx, {
      system:
        'Corrige la ortografía, gramática y puntuación en español. Devuelve el texto corregido y, debajo, una lista breve de cambios importantes. No cambies el significado.',
      prompt: text
    });
  }
};

const codigo = {
  name: 'codigo',
  aliases: ['code', 'programar'],
  category: 'ai',
  description: 'Pide ayuda para escribir o explicar código.',
  usage: '#codigo <petición>',
  cooldown: 5000,
  async execute(ctx) {
    const prompt = requirePrompt(
      ctx,
      `Describe lo que necesitas programar. Ejemplo: ${ctx.usedPrefix}codigo función en JavaScript que valide un correo.`
    );
    await textCommand(ctx, {
      system:
        'Eres un ingeniero de software senior. Responde en español con código completo y ejecutable, explica los supuestos y menciona dependencias. No inventes APIs. Si falta información, pide lo necesario.',
      prompt,
      maxTokens: 1200
    });
  }
};

module.exports = [ia, gem, groq, masiv, genimg, copilot, blackbox, resumir, traducir, corregir, codigo];
