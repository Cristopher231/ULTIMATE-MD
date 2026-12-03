'use strict';

const axios = require('axios');
const config = require('../config');

class AIError extends Error {
  constructor(message, code = 'AI_ERROR', status = null, attempts = []) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
    this.attempts = attempts;
  }
}

const PROVIDERS = {
  gemini: {
    label: 'Gemini',
    env: 'GEMINI_API_KEY',
    vision: true,
    image: true
  },
  groq: {
    label: 'Groq',
    env: 'GROQ_API_KEY',
    vision: true,
    image: false
  },
  openrouter: {
    label: 'OpenRouter',
    env: 'OPENROUTER_API_KEY',
    vision: true,
    image: false
  },
  openai: {
    label: 'OpenAI',
    env: 'OPENAI_API_KEY',
    vision: true,
    image: true
  },
  copilot: {
    label: 'GitHub Models',
    env: 'GITHUB_TOKEN',
    vision: false,
    image: false
  },
  blackbox: {
    label: 'Blackbox',
    env: 'BLACKBOX_API_KEY + BLACKBOX_BASE_URL + BLACKBOX_MODEL',
    vision: false,
    image: false
  }
};

// El orden importa: el primer proveedor configurado responde por defecto y,
// si falla, se intenta el siguiente. Visión e imagen usan solo proveedores que
// realmente aceptan ese tipo de contenido.
const PROVIDER_ORDER = {
  text: ['gemini', 'groq', 'openrouter', 'openai', 'copilot', 'blackbox'],
  vision: ['gemini', 'groq', 'openrouter', 'openai'],
  image: ['gemini', 'openai']
};

const VISION_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function hasOpenAI() {
  return Boolean(config.ai.openaiKey);
}

function hasGemini() {
  return Boolean(config.ai.geminiKey);
}

// Gemini 2.5 Flash Image (Nano Banana) usa la misma clave que Gemini texto,
// pero un modelo distinto. Se expone aparte para que #estado lo muestre bien.
function hasGeminiImage() {
  return Boolean(config.ai.geminiKey && config.ai.geminiImageModel);
}

function hasGroq() {
  return Boolean(config.ai.groqKey);
}

function hasCopilot() {
  return Boolean(config.ai.githubToken);
}

function hasBlackbox() {
  return Boolean(config.ai.blackboxKey && config.ai.blackboxBaseUrl && config.ai.blackboxModel);
}

function hasOpenRouter() {
  return Boolean(config.ai.openrouterKey);
}

function isConfigured(provider) {
  switch (provider) {
    case 'gemini':
      return hasGemini();
    case 'groq':
      return hasGroq();
    case 'openrouter':
      return hasOpenRouter();
    case 'openai':
      return hasOpenAI();
    case 'copilot':
      return hasCopilot();
    case 'blackbox':
      return hasBlackbox();
    default:
      return false;
  }
}

function providerLabel(provider) {
  return (PROVIDERS[provider] && PROVIDERS[provider].label) || String(provider || 'Proveedor');
}

function providerOrder(kind = 'text') {
  return [...(PROVIDER_ORDER[kind] || PROVIDER_ORDER.text)];
}

function defaultProvider() {
  return PROVIDER_ORDER.text.find((provider) => isConfigured(provider)) || '';
}

function defaultVisionProvider() {
  return PROVIDER_ORDER.vision.find((provider) => isConfigured(provider)) || '';
}

function defaultImageProvider() {
  return PROVIDER_ORDER.image.find((provider) => isConfigured(provider)) || '';
}

function ensureProvider(provider) {
  const requested = normalizeProvider(provider);
  if (!requested) {
    const selected = defaultProvider();
    if (!selected) {
      throw new AIError(
        'No hay ningún proveedor de IA configurado. Añade GEMINI_API_KEY, GROQ_API_KEY u OPENROUTER_API_KEY en .env.',
        'AI_NOT_CONFIGURED'
      );
    }
    return selected;
  }
  if (!PROVIDERS[requested]) throw new AIError(`Proveedor de IA no soportado: ${requested}.`, 'AI_PROVIDER');
  if (!isConfigured(requested)) {
    throw new AIError(`Falta ${PROVIDERS[requested].env} en .env.`, 'AI_NOT_CONFIGURED');
  }
  return requested;
}

function providerStatus() {
  return PROVIDER_ORDER.text.map((id) => ({
    id,
    label: PROVIDERS[id].label,
    configured: isConfigured(id),
    vision: PROVIDERS[id].vision,
    image: PROVIDERS[id].image
  }));
}

function imageProviderStatus() {
  return PROVIDER_ORDER.image.map((id) => ({
    id,
    label: PROVIDERS[id].label,
    configured: isConfigured(id)
  }));
}

function normalizeProvider(provider) {
  const value = String(provider || '').trim().toLowerCase();
  return !value || value === 'default' ? '' : value;
}

function resolveChain(provider, kind = 'text') {
  const order = PROVIDER_ORDER[kind] || PROVIDER_ORDER.text;
  const requested = normalizeProvider(provider);
  if (requested && !PROVIDERS[requested]) {
    throw new AIError(`Proveedor de IA no soportado: ${requested}.`, 'AI_PROVIDER');
  }
  if (requested && !order.includes(requested)) {
    const capability = kind === 'vision' ? 'imágenes' : 'generación de imágenes';
    throw new AIError(`${providerLabel(requested)} no admite ${capability}.`, 'AI_PROVIDER');
  }

  const chain = requested ? [requested, ...order.filter((id) => id !== requested)] : [...order];
  const available = chain.filter((id) => id === requested || isConfigured(id));

  if (!available.length) {
    if (requested) {
      throw new AIError(`Falta ${PROVIDERS[requested].env} en .env.`, 'AI_NOT_CONFIGURED');
    }
    throw new AIError(
      'No hay ningún proveedor de IA configurado. Añade GEMINI_API_KEY, GROQ_API_KEY u OPENROUTER_API_KEY en .env.',
      'AI_NOT_CONFIGURED'
    );
  }
  return { requested, chain: available };
}

function redactSecrets(value) {
  let text = String(value || '');
  const secrets = [
    config.ai.geminiKey,
    config.ai.groqKey,
    config.ai.openrouterKey,
    config.ai.openaiKey,
    config.ai.githubToken,
    config.ai.blackboxKey
  ]
    .filter((secret) => typeof secret === 'string' && secret.length >= 8)
    .sort((left, right) => right.length - left.length);
  for (const secret of secrets) text = text.split(secret).join('***');
  return text.replace(/\b(?:sk-or-v1-|gsk_|sk-|AQ\.)[A-Za-z0-9._-]{12,}\b/g, '***');
}

function errorDetail(data) {
  if (!data) return '';
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const raw = data.error?.message || data.error || data.message || data.detail || '';
    if (typeof raw === 'string') return raw;
    try {
      return JSON.stringify(raw);
    } catch {
      return '';
    }
  }
  return String(data);
}

function describeError(error, provider) {
  if (error instanceof AIError) return error;
  const status = (error.response && error.response.status) || null;
  const detail = redactSecrets(errorDetail(error.response && error.response.data)).replace(/\s+/g, ' ').trim();
  const aborted = error.code === 'ECONNABORTED' || /timeout/i.test(String(error.message || ''));
  const reason = status ? `HTTP ${status}` : aborted ? 'tiempo de espera agotado' : 'error de red';
  const code = status === 401 || status === 403
    ? 'AI_AUTH'
    : status === 429
      ? 'AI_QUOTA'
      : aborted
        ? 'AI_TIMEOUT'
        : 'AI_PROVIDER_ERROR';
  const message = `${providerLabel(provider)} (${reason})${detail ? `: ${detail.slice(0, 260)}` : '.'}`;
  return new AIError(message, code, status);
}

function finalError(attempts, prefix = 'No se pudo obtener respuesta de la IA.') {
  const lines = attempts.map((attempt) => `▸ ${attempt.message}`);
  const error = new AIError(
    [prefix, ...lines].join('\n'),
    attempts.length && attempts.every((attempt) => attempt.code === 'AI_NOT_CONFIGURED')
      ? 'AI_NOT_CONFIGURED'
      : 'AI_PROVIDER_ERROR',
    attempts.length ? attempts[attempts.length - 1].status : null,
    attempts
  );
  return error;
}

function normalizeImage(image) {
  if (!image) return null;
  const buffer = Buffer.isBuffer(image.buffer) ? image.buffer : Buffer.from(image.buffer || []);
  if (!buffer.length) throw new AIError('La imagen citada está vacía.', 'AI_INPUT');
  if (buffer.length > config.maxAiImageBytes) {
    throw new AIError(
      `La imagen supera el límite de ${Math.round(config.maxAiImageBytes / 1024 / 1024)} MB para IA.`,
      'AI_INPUT'
    );
  }
  let mimetype = String(image.mimetype || '').toLowerCase().split(';')[0].trim();
  if (mimetype === 'image/jpg') mimetype = 'image/jpeg';
  if (!VISION_MIME_TYPES.has(mimetype)) {
    throw new AIError(
      `Formato de imagen no compatible: ${mimetype || 'desconocido'}. Usa JPEG, PNG, WEBP o GIF.`,
      'AI_INPUT'
    );
  }
  return { buffer, mimetype };
}

function geminiHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-goog-api-key': config.ai.geminiKey,
    'User-Agent': 'ULTIMATE-MD/1.0'
  };
}

async function geminiRequest(model, body, timeout = 90000) {
  return axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    body,
    {
      timeout,
      headers: geminiHeaders(),
      maxBodyLength: 30 * 1024 * 1024,
      maxContentLength: 40 * 1024 * 1024,
      validateStatus: (status) => status >= 200 && status < 300
    }
  );
}

async function geminiText({ prompt, system, image, maxTokens = 900 }) {
  const parts = [{ text: prompt }];
  if (image) {
    parts.push({
      inline_data: {
        mime_type: image.mimetype,
        data: image.buffer.toString('base64')
      }
    });
  }
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 }
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  const response = await geminiRequest(
    image ? config.ai.geminiVisionModel : config.ai.geminiModel,
    body,
    image ? 120000 : 90000
  );
  const candidate = response.data?.candidates?.[0];
  const output = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  const text = output
    .filter((part) => typeof part.text === 'string' && part.thought !== true)
    .map((part) => part.text)
    .join('')
    .trim();
  if (!text) {
    const blocked = response.data?.promptFeedback?.blockReason;
    const finish = candidate?.finishReason;
    throw new AIError(
      `Gemini no devolvió texto${blocked ? ` (bloqueado: ${blocked})` : finish ? ` (finishReason: ${finish})` : '.'}`,
      'AI_EMPTY'
    );
  }
  return text;
}

async function geminiImage(prompt) {
  const response = await geminiRequest(
    config.ai.geminiImageModel,
    {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      // Nano Banana (Gemini 2.5 Flash Image) devuelve la imagen como
      // inlineData dentro de los parts del candidato.
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
    },
    180000
  );

  const candidate = response.data?.candidates?.[0];
  const parts = candidate?.content?.parts;
  if (!Array.isArray(parts) || !parts.length) {
    const blocked = response.data?.promptFeedback?.blockReason;
    throw new AIError(
      blocked ? `Gemini bloqueó la generación (${blocked}).` : 'Gemini no devolvió contenido para la imagen.',
      'AI_EMPTY'
    );
  }

  const imagePart = parts.find((part) => {
    const inline = part.inlineData || part.inline_data;
    return Boolean(inline && (inline.data || inline.bytesBase64Encoded));
  });
  if (!imagePart) {
    const note = parts.map((part) => part.text || '').join(' ').trim().slice(0, 240);
    throw new AIError(`Gemini no devolvió una imagen${note ? `: ${note}` : '.'}`, 'AI_EMPTY');
  }

  const inline = imagePart.inlineData || imagePart.inline_data;
  const data = inline.data || inline.bytesBase64Encoded;
  const mimetype = inline.mimeType || inline.mime_type || 'image/png';
  return { buffer: Buffer.from(data, 'base64'), mimetype };
}

async function openAICompatible({
  baseUrl,
  apiKey,
  model,
  prompt,
  system,
  image,
  maxTokens = 900,
  headers = {},
  provider
}) {
  if (!baseUrl) throw new AIError(`Falta la URL base de ${providerLabel(provider)} en .env.`, 'AI_NOT_CONFIGURED');
  if (!model) throw new AIError(`Falta el modelo de ${providerLabel(provider)} en .env.`, 'AI_NOT_CONFIGURED');

  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  if (image) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        {
          type: 'image_url',
          image_url: {
            url: `data:${image.mimetype};base64,${image.buffer.toString('base64')}`
          }
        }
      ]
    });
  } else {
    messages.push({ role: 'user', content: prompt });
  }

  const response = await axios.post(
    `${baseUrl}/chat/completions`,
    {
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.7
    },
    {
      timeout: image ? 120000 : 90000,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'ULTIMATE-MD/1.0',
        ...headers
      },
      maxBodyLength: 30 * 1024 * 1024,
      maxContentLength: 30 * 1024 * 1024,
      validateStatus: (status) => status >= 200 && status < 300
    }
  );

  const choice = response.data?.choices?.[0];
  const content = choice?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => (typeof part === 'string' ? part : part.text || '')).join('')
    : String(content || '');
  if (!text.trim()) {
    throw new AIError(
      `${providerLabel(provider)} no devolvió texto${choice?.finish_reason ? ` (finish_reason: ${choice.finish_reason})` : '.'}`,
      'AI_EMPTY'
    );
  }
  return text.trim();
}

async function callTextProvider(provider, args) {
  switch (provider) {
    case 'gemini':
      return geminiText(args);
    case 'groq':
      return openAICompatible({
        baseUrl: config.ai.groqBaseUrl,
        apiKey: config.ai.groqKey,
        model: args.image ? config.ai.groqVisionModel : config.ai.groqModel,
        prompt: args.prompt,
        system: args.system,
        image: args.image,
        maxTokens: args.maxTokens,
        provider
      });
    case 'openrouter':
      return openAICompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: config.ai.openrouterKey,
        model: args.image ? config.ai.openrouterVisionModel : config.ai.openrouterModel,
        prompt: args.prompt,
        system: args.system,
        image: args.image,
        maxTokens: args.maxTokens,
        provider,
        headers: {
          'HTTP-Referer': config.repoUrl || 'https://github.com/',
          'X-Title': config.botName || 'ULTIMATE-MD'
        }
      });
    case 'openai':
      return openAICompatible({
        baseUrl: config.ai.openaiBaseUrl,
        apiKey: config.ai.openaiKey,
        model: args.image ? config.ai.openaiVisionModel : config.ai.openaiModel,
        prompt: args.prompt,
        system: args.system,
        image: args.image,
        maxTokens: args.maxTokens,
        provider
      });
    case 'copilot':
      return openAICompatible({
        baseUrl: config.ai.copilotBaseUrl,
        apiKey: config.ai.githubToken,
        model: config.ai.copilotModel,
        prompt: args.prompt,
        system: args.system,
        image: null,
        maxTokens: args.maxTokens,
        provider
      });
    case 'blackbox':
      return openAICompatible({
        baseUrl: config.ai.blackboxBaseUrl,
        apiKey: config.ai.blackboxKey,
        model: config.ai.blackboxModel,
        prompt: args.prompt,
        system: args.system,
        image: null,
        maxTokens: args.maxTokens,
        provider
      });
    default:
      throw new AIError(`Proveedor de IA no soportado: ${provider}.`, 'AI_PROVIDER');
  }
}

async function generateTextDetailed(
  prompt,
  { provider = 'default', system = null, maxTokens = 900, image = null } = {}
) {
  const normalizedImage = normalizeImage(image);
  let value = String(prompt || '').trim();
  if (!value && normalizedImage) {
    value = 'Describe la imagen en detalle. Indica lo que ves, el texto visible y cualquier detalle relevante.';
  }
  if (!value) throw new AIError('El texto está vacío.', 'AI_INPUT');
  if (value.length > config.maxAiInput) {
    throw new AIError(`El texto supera el límite de ${config.maxAiInput} caracteres.`, 'AI_INPUT');
  }

  const { requested, chain } = resolveChain(provider, normalizedImage ? 'vision' : 'text');
  const attempts = [];

  for (const id of chain) {
    if (!isConfigured(id)) {
      attempts.push({
        provider: id,
        code: 'AI_NOT_CONFIGURED',
        status: null,
        message: `Falta ${PROVIDERS[id].env} en .env.`
      });
      continue;
    }
    try {
      const text = await callTextProvider(id, {
        prompt: value,
        system,
        image: normalizedImage,
        maxTokens
      });
      return {
        text,
        provider: id,
        requested,
        fallback: Boolean(requested && requested !== id),
        attempts
      };
    } catch (error) {
      const normalized = describeError(error, id);
      attempts.push({
        provider: id,
        code: normalized.code,
        status: normalized.status,
        message: normalized.message
      });
    }
  }

  throw finalError(attempts);
}

async function generateText(prompt, options = {}) {
  const result = await generateTextDetailed(prompt, options);
  return result.text;
}

async function openAIImage(prompt) {
  const body = {
    model: config.ai.imageModel,
    prompt,
    n: 1,
    size: '1024x1024'
  };
  // gpt-image-1 siempre devuelve b64_json y no acepta response_format.
  if (!/^gpt-image/i.test(config.ai.imageModel)) body.response_format = 'b64_json';

  const response = await axios.post(`${config.ai.openaiBaseUrl}/images/generations`, body, {
    timeout: 180000,
    headers: {
      Authorization: `Bearer ${config.ai.openaiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'ULTIMATE-MD/1.0'
    },
    maxBodyLength: 30 * 1024 * 1024,
    validateStatus: (status) => status >= 200 && status < 300
  });

  const item = response.data?.data?.[0];
  if (!item) throw new AIError('OpenAI no devolvió una imagen.', 'AI_EMPTY');
  if (item.b64_json) return { buffer: Buffer.from(item.b64_json, 'base64'), mimetype: 'image/png' };
  if (item.url) {
    const image = await axios.get(item.url, {
      responseType: 'arraybuffer',
      timeout: 60000,
      maxContentLength: 30 * 1024 * 1024,
      maxBodyLength: 30 * 1024 * 1024,
      headers: { 'User-Agent': 'ULTIMATE-MD/1.0' },
      validateStatus: (status) => status >= 200 && status < 300
    });
    return { buffer: Buffer.from(image.data), mimetype: image.headers['content-type'] || 'image/png' };
  }
  throw new AIError('La respuesta de imagen no contiene datos.', 'AI_EMPTY');
}

async function callImageProvider(provider, prompt) {
  if (provider === 'gemini') return geminiImage(prompt);
  if (provider === 'openai') return openAIImage(prompt);
  throw new AIError(`Proveedor de imágenes no soportado: ${provider}.`, 'AI_PROVIDER');
}

async function generateImage(prompt, { provider = 'default' } = {}) {
  const value = String(prompt || '').trim();
  if (!value) throw new AIError('La descripción de la imagen está vacía.', 'AI_INPUT');
  if (value.length > config.maxAiInput) {
    throw new AIError(`La descripción supera el límite de ${config.maxAiInput} caracteres.`, 'AI_INPUT');
  }

  const { requested, chain } = resolveChain(provider, 'image');
  const attempts = [];

  for (const id of chain) {
    if (!isConfigured(id)) {
      attempts.push({
        provider: id,
        code: 'AI_NOT_CONFIGURED',
        status: null,
        message: `Falta ${PROVIDERS[id].env} en .env.`
      });
      continue;
    }
    try {
      const image = await callImageProvider(id, value);
      return {
        ...image,
        provider: id,
        requested,
        fallback: Boolean(requested && requested !== id),
        attempts
      };
    } catch (error) {
      const normalized = describeError(error, id);
      attempts.push({
        provider: id,
        code: normalized.code,
        status: normalized.status,
        message: normalized.message
      });
    }
  }

  const error = finalError(attempts, 'No se pudo generar la imagen.');
  if (!hasOpenAI()) {
    error.message += '\n▸ Consejo: configura OPENAI_API_KEY como respaldo o habilita cuota/facturación para Gemini Images.';
  }
  throw error;
}

module.exports = {
  AIError,
  PROVIDERS,
  PROVIDER_ORDER,
  providerOrder,
  hasOpenAI,
  hasGemini,
  hasGeminiImage,
  hasGroq,
  hasCopilot,
  hasBlackbox,
  hasOpenRouter,
  isConfigured,
  providerStatus,
  imageProviderStatus,
  defaultProvider,
  defaultVisionProvider,
  defaultImageProvider,
  ensureProvider,
  generateText,
  generateTextDetailed,
  generateImage
};
