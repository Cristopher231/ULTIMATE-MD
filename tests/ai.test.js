'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const axios = require('axios');
const { setup, cleanup, config } = require('./helpers');
const ai = require('../src/services/ai');

test.before(setup);
test.after(cleanup);

const originalPost = axios.post;
const originalGet = axios.get;

function resetKeys() {
  config.ai.openaiKey = '';
  config.ai.geminiKey = '';
  config.ai.groqKey = '';
  config.ai.openrouterKey = '';
  config.ai.githubToken = '';
  config.ai.blackboxKey = '';
  config.ai.blackboxBaseUrl = '';
  config.ai.blackboxModel = '';
  config.maxAiImageBytes = 8 * 1024 * 1024;
}

function httpError(status, message) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: { error: { message } } }
  });
}

function mockPost(handler) {
  axios.post = async (url, body, options) => handler({ url, body, options });
}

test.beforeEach(() => {
  resetKeys();
  axios.post = originalPost;
  axios.get = originalGet;
});

test.afterEach(() => {
  axios.post = originalPost;
  axios.get = originalGet;
});

test('el orden de respaldo usa Gemini, Groq, OpenRouter, OpenAI, GitHub y Blackbox', () => {
  assert.deepEqual(ai.providerOrder('text'), ['gemini', 'groq', 'openrouter', 'openai', 'copilot', 'blackbox']);
  assert.deepEqual(ai.providerOrder('vision'), ['gemini', 'groq', 'openrouter', 'openai']);
  assert.deepEqual(ai.providerOrder('image'), ['gemini', 'openai']);
});

test('el estado lista Groq, OpenRouter y sus capacidades reales', () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  config.ai.groqKey = 'groq-key-1234567890';
  config.ai.openrouterKey = 'openrouter-key-1234567890';

  const status = ai.providerStatus();
  const gemini = status.find((provider) => provider.id === 'gemini');
  const groq = status.find((provider) => provider.id === 'groq');
  const openrouter = status.find((provider) => provider.id === 'openrouter');
  const copilot = status.find((provider) => provider.id === 'copilot');

  assert.equal(gemini.configured, true);
  assert.equal(gemini.vision, true);
  assert.equal(gemini.image, true);
  assert.equal(groq.configured, true);
  assert.equal(groq.vision, true);
  assert.equal(groq.image, false);
  assert.equal(openrouter.configured, true);
  assert.equal(openrouter.vision, true);
  assert.equal(copilot.vision, false);
  assert.deepEqual(
    ai.imageProviderStatus().filter((provider) => provider.configured).map((provider) => provider.id),
    ['gemini']
  );
});

test('el proveedor por defecto es el primero configurado en el orden', () => {
  config.ai.geminiKey = '';
  config.ai.groqKey = 'groq-key-1234567890';
  config.ai.openrouterKey = 'openrouter-key-1234567890';
  assert.equal(ai.defaultProvider(), 'groq');
  assert.equal(ai.defaultVisionProvider(), 'groq');
});

test('si Gemini falla, el texto se responde con Groq y se conserva el intento', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  config.ai.groqKey = 'groq-key-1234567890';

  mockPost(({ url }) => {
    if (url.includes('generativelanguage.googleapis.com')) throw httpError(401, 'invalid key');
    if (url.includes('api.groq.com')) {
      return { data: { choices: [{ message: { content: 'Hola desde Groq' } }] } };
    }
    throw new Error(`URL inesperada: ${url}`);
  });

  const result = await ai.generateTextDetailed('Hola', { provider: 'gemini' });
  assert.equal(result.text, 'Hola desde Groq');
  assert.equal(result.provider, 'groq');
  assert.equal(result.requested, 'gemini');
  assert.equal(result.fallback, true);
  assert.equal(result.attempts.length, 1);
  assert.equal(result.attempts[0].provider, 'gemini');
  assert.match(result.attempts[0].message, /HTTP 401/);
  assert.ok(!result.attempts[0].message.includes('gemini-key-1234567890'));
});

test('si todos los proveedores fallan, el error incluye cada intento', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  config.ai.groqKey = 'groq-key-1234567890';

  mockPost(() => {
    throw httpError(500, 'fallo interno');
  });

  await assert.rejects(
    () => ai.generateText('Hola', { provider: 'gemini' }),
    (error) => {
      assert.equal(error.code, 'AI_PROVIDER_ERROR');
      assert.match(error.message, /Gemini/);
      assert.match(error.message, /Groq/);
      assert.match(error.message, /HTTP 500/);
      return true;
    }
  );
});

test('Gemini visión envía inline_data y usa la cabecera x-goog-api-key', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  config.ai.geminiVisionModel = 'gemini-vision-test';
  const imageBuffer = Buffer.from('imagen-de-prueba');
  let captured = null;

  mockPost(({ url, body, options }) => {
    captured = { url, body, options };
    return { data: { candidates: [{ content: { parts: [{ text: 'Veo un gato.' }] } }] } };
  });

  const result = await ai.generateTextDetailed('¿Qué ves?', {
    image: { buffer: imageBuffer, mimetype: 'image/png' }
  });

  assert.equal(result.text, 'Veo un gato.');
  assert.equal(result.provider, 'gemini');
  assert.ok(captured.url.endsWith('/models/gemini-vision-test:generateContent'));
  assert.ok(!captured.url.includes('key='));
  assert.equal(captured.options.headers['x-goog-api-key'], 'gemini-key-1234567890');
  assert.equal(captured.body.contents[0].parts[0].text, '¿Qué ves?');
  assert.deepEqual(captured.body.contents[0].parts[1].inline_data, {
    mime_type: 'image/png',
    data: imageBuffer.toString('base64')
  });
});

test('Groq visión usa image_url con data URL y el modelo de visión', async () => {
  config.ai.groqKey = 'groq-key-1234567890';
  config.ai.groqVisionModel = 'qwen-vision-test';
  const imageBuffer = Buffer.from('imagen-groq');
  let captured = null;

  mockPost(({ url, body, options }) => {
    captured = { url, body, options };
    return { data: { choices: [{ message: { content: 'Veo una imagen.' } }] } };
  });

  const result = await ai.generateTextDetailed('Descríbela', {
    image: { buffer: imageBuffer, mimetype: 'image/jpeg' }
  });

  assert.equal(result.provider, 'groq');
  assert.equal(captured.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(captured.body.model, 'qwen-vision-test');
  assert.equal(captured.options.headers.Authorization, 'Bearer groq-key-1234567890');
  const parts = captured.body.messages[0].content;
  assert.equal(parts[0].text, 'Descríbela');
  assert.equal(
    parts[1].image_url.url,
    `data:image/jpeg;base64,${imageBuffer.toString('base64')}`
  );
});

test('OpenRouter usa su endpoint, modelo y cabeceras de identificación', async () => {
  config.ai.openrouterKey = 'openrouter-key-1234567890';
  config.ai.openrouterModel = 'modelo/openrouter-test';
  let captured = null;

  mockPost(({ url, body, options }) => {
    captured = { url, body, options };
    return { data: { choices: [{ message: { content: 'Hola desde OpenRouter' } }] } };
  });

  const result = await ai.generateTextDetailed('Hola', { provider: 'openrouter' });
  assert.equal(result.text, 'Hola desde OpenRouter');
  assert.equal(captured.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(captured.body.model, 'modelo/openrouter-test');
  assert.equal(captured.options.headers.Authorization, 'Bearer openrouter-key-1234567890');
  assert.ok(captured.options.headers['HTTP-Referer']);
  assert.ok(captured.options.headers['X-Title']);
});

test('las imágenes usan Gemini y caen a OpenAI cuando Gemini falla', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  config.ai.openaiKey = 'openai-key-1234567890';
  config.ai.imageModel = 'gpt-image-1';
  let openAIBody = null;

  mockPost(({ url, body }) => {
    if (url.includes('generativelanguage.googleapis.com')) throw httpError(429, 'quota exceeded');
    if (url.includes('/images/generations')) {
      openAIBody = body;
      return { data: { data: [{ b64_json: Buffer.from('png-de-prueba').toString('base64') }] } };
    }
    throw new Error(`URL inesperada: ${url}`);
  });

  const image = await ai.generateImage('Un gato astronauta');
  assert.equal(image.provider, 'openai');
  assert.deepEqual(image.buffer, Buffer.from('png-de-prueba'));
  assert.equal(image.mimetype, 'image/png');
  assert.equal(openAIBody.model, 'gpt-image-1');
  assert.equal('response_format' in openAIBody, false);
});

test('sin OpenAI ni cuota de Gemini, el error de imagen es explícito', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';

  mockPost(() => {
    throw httpError(429, 'quota exceeded');
  });

  await assert.rejects(
    () => ai.generateImage('Un gato'),
    (error) => {
      assert.equal(error.code, 'AI_PROVIDER_ERROR');
      assert.match(error.message, /Gemini/);
      assert.match(error.message, /OPENAI_API_KEY/);
      return true;
    }
  );
});

test('una imagen con formato no compatible se rechaza antes de llamar a la API', async () => {
  config.ai.geminiKey = 'gemini-key-1234567890';
  let called = false;
  mockPost(() => {
    called = true;
    return { data: {} };
  });

  await assert.rejects(
    () => ai.generateText('Analiza', { image: { buffer: Buffer.from('pdf'), mimetype: 'application/pdf' } }),
    (error) => {
      assert.equal(error.code, 'AI_INPUT');
      assert.match(error.message, /Formato de imagen no compatible/);
      return true;
    }
  );
  assert.equal(called, false);
});

test('sin proveedores configurados el error explica qué variables faltan', async () => {
  await assert.rejects(
    () => ai.generateText('Hola'),
    (error) => {
      assert.equal(error.code, 'AI_NOT_CONFIGURED');
      assert.match(error.message, /GEMINI_API_KEY/);
      assert.match(error.message, /GROQ_API_KEY/);
      assert.match(error.message, /OPENROUTER_API_KEY/);
      return true;
    }
  );
});

test('no hay claves reales quemadas en el código ni en la documentación', () => {
  const rootDir = path.resolve(__dirname, '..');
  const targets = ['src', 'scripts', 'tests', 'docs', 'README.md', '.env.example'];
  const pattern = /(?:AQ\.[A-Za-z0-9_-]{25,}|AIza[0-9A-Za-z_-]{30,}|gsk_[A-Za-z0-9]{25,}|sk-or-v1-[a-f0-9]{50,}|sk-[A-Za-z0-9]{32,})/;
  const failures = [];

  function walk(target) {
    const full = path.join(rootDir, target);
    if (!fs.existsSync(full)) return;
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      const content = fs.readFileSync(full, 'utf8');
      if (pattern.test(content)) failures.push(target);
      return;
    }
    for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      walk(path.join(target, entry.name));
    }
  }

  for (const target of targets) walk(target);
  assert.deepEqual(failures, []);
});
