'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, cleanup } = require('./helpers');
const ai = require('../src/services/ai');
const commands = require('../src/commands/ai/ai');

test.before(setup);
test.after(cleanup);

const ia = commands.find((command) => command.name === 'ia');
const originalGenerate = ai.generateTextDetailed;

function fakeContext({ argsText = '', withImage = true, currentImage = false } = {}) {
  const replies = [];
  const ctx = {
    argsText,
    quotedText: '',
    usedPrefix: '#',
    replies,
    sock: { sendPresenceUpdate: async () => {} },
    getMediaType: () => (currentImage ? 'image' : null),
    getQuoted: () =>
      withImage && !currentImage
        ? { message: { imageMessage: { mimetype: 'image/jpeg', caption: '' } } }
        : { message: { conversation: 'solo texto' } },
    downloadMedia: async () => ({ buffer: Buffer.from('imagen-citada'), mimetype: 'image/jpeg' }),
    reply: async (text) => {
      replies.push(String(text));
    },
    send: async (text) => {
      replies.push(String(text));
    }
  };
  return ctx;
}

test.afterEach(() => {
  ai.generateTextDetailed = originalGenerate;
});

test('el comando principal envía la imagen citada al servicio de visión', async () => {
  let captured = null;
  ai.generateTextDetailed = async (prompt, options) => {
    captured = { prompt, options };
    return { text: 'Veo un gato.', provider: 'gemini', requested: '', fallback: false, attempts: [] };
  };

  const ctx = fakeContext({ argsText: '¿Qué animal es?' });
  await ia.execute(ctx);

  assert.equal(captured.prompt, '¿Qué animal es?');
  assert.equal(captured.options.image.mimetype, 'image/jpeg');
  assert.deepEqual(captured.options.image.buffer, Buffer.from('imagen-citada'));
  assert.deepEqual(ctx.replies, ['Veo un gato.']);
});

test('el comando principal acepta una imagen citada sin texto', async () => {
  let captured = null;
  ai.generateTextDetailed = async (prompt, options) => {
    captured = { prompt, options };
    return { text: 'Descripción automática.', provider: 'gemini', requested: '', fallback: false, attempts: [] };
  };

  const ctx = fakeContext({ argsText: '' });
  await ia.execute(ctx);

  assert.equal(captured.prompt, '');
  assert.ok(captured.options.image);
  assert.deepEqual(ctx.replies, ['Descripción automática.']);
});

test('el comando principal acepta la imagen enviada junto al comando', async () => {
  let captured = null;
  ai.generateTextDetailed = async (prompt, options) => {
    captured = { prompt, options };
    return { text: 'La imagen muestra algo.', provider: 'gemini', requested: '', fallback: false, attempts: [] };
  };

  const ctx = fakeContext({ argsText: 'Analiza esta imagen', currentImage: true });
  await ia.execute(ctx);

  assert.equal(captured.prompt, 'Analiza esta imagen');
  assert.ok(captured.options.image);
  assert.deepEqual(captured.options.image.buffer, Buffer.from('imagen-citada'));
  assert.deepEqual(ctx.replies, ['La imagen muestra algo.']);
});

test('sin texto y sin imagen, el comando principal explica el uso', async () => {
  let called = false;
  ai.generateTextDetailed = async () => {
    called = true;
    return { text: 'no debería ejecutarse', provider: 'gemini', requested: '', fallback: false, attempts: [] };
  };

  const ctx = fakeContext({ argsText: '', withImage: false });
  await assert.rejects(() => ia.execute(ctx), (error) => {
    assert.equal(error.code, 'USAGE');
    assert.match(error.message, /Escribe tu mensaje/);
    return true;
  });
  assert.equal(called, false);
});

test('si un proveedor forzado falla, la respuesta avisa qué respaldo se usó', async () => {
  ai.generateTextDetailed = async () => ({
    text: 'Hola desde Gemini.',
    provider: 'gemini',
    requested: 'openrouter',
    fallback: true,
    attempts: [{ provider: 'openrouter', code: 'AI_AUTH', message: 'OpenRouter (HTTP 401).' }]
  });

  const masiv = commands.find((command) => command.name === 'masiv');
  const ctx = fakeContext({ argsText: 'Hola', withImage: false });
  await masiv.execute(ctx);

  assert.equal(ctx.replies.length, 1);
  assert.match(ctx.replies[0], /Hola desde Gemini\./);
  assert.match(ctx.replies[0], /OpenRouter no respondió/);
  assert.match(ctx.replies[0], /Respondió Gemini como respaldo automático/);
});
