'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, cleanup } = require('./helpers');
const coupleDb = require('../src/database/couple');
const couple = require('../src/services/couple');
const { QUESTIONS, GROUPS } = require('../src/data/coupleQuestions');

test.before(setup);
test.after(cleanup);

const chatJid = '120363000000000001@g.us';
const senderJid = '5210000000001@s.whatsapp.net';

function freshState() {
  return {
    insultStreak: 0,
    sadStreak: 0,
    praiseStreak: 0,
    neutralStreak: 0,
    replies: [],
    mutedUntil: 0,
    lastMood: 'intermedio',
    updatedAt: Date.now()
  };
}

test('el banco de preguntas tiene exactamente 500 preguntas y todos los grupos', () => {
  assert.equal(QUESTIONS.length, 500);
  for (const group of ['cariño', 'pareja', 'feliz', 'triste', 'enojado', 'intermedio', 'mal']) {
    assert.ok(Array.isArray(GROUPS[group]), `Falta el grupo ${group}`);
    assert.ok(GROUPS[group].length > 0, `El grupo ${group} está vacío`);
  }
  const total = Object.values(GROUPS).reduce((sum, list) => sum + list.length, 0);
  assert.equal(total, 500);
  for (const question of QUESTIONS) {
    assert.equal(typeof question.text, 'string');
    assert.ok(question.text.trim().length >= 8, `Pregunta demasiado corta: ${question.text}`);
  }
});

test('clasifica saludos, insultos, disculpas y peticiones de preguntas', () => {
  assert.equal(couple.classifyIntent('Hola, Botsito').intent, 'greeting');
  assert.equal(couple.classifyIntent('eres un idiota').intent, 'insult');
  assert.equal(couple.classifyIntent('perdón, no era mi intención').intent, 'apology');
  assert.equal(couple.classifyIntent('siguiente pregunta').intent, 'ask_more');
  assert.equal(couple.classifyIntent('dime una pregunta de pareja').intent, 'ask_category');
  assert.equal(couple.classifyIntent('pregunta 42').intent, 'ask_number');
  assert.equal(couple.classifyIntent('cómo estás hoy').intent, 'status');
  assert.equal(couple.classifyIntent('me quieres').intent, 'love');
});

test('el humor cambia según el trato y los insultos repetidos', () => {
  const state = freshState();
  assert.equal(couple.detectMood('te quiero mucho, mi amor', 'intermedio', { state }), 'feliz');

  const insultState = freshState();
  assert.equal(couple.detectMood('eres un idiota', 'intermedio', { state: insultState }), 'enojado');
  assert.equal(couple.detectMood('qué estúpido eres', 'intermedio', { state: insultState }), 'enojado');
  assert.equal(couple.detectMood('eres basura', 'intermedio', { state: insultState }), 'mal');

  assert.equal(couple.detectMood('me siento muy triste', 'intermedio', { state: freshState() }), 'triste');
  assert.equal(couple.detectMood('ponte feliz', 'triste', { state: freshState() }), 'feliz');
  assert.equal(couple.detectMood('buenas noches', 'feliz', { gapMs: 50 * 60 * 1000 }), 'mal');
});

test('la progresión de etapas y la selección de preguntas respetan el banco', () => {
  assert.equal(couple.stageFor(0), 1);
  assert.equal(couple.stageFor(5), 2);
  assert.equal(couple.stageFor(12), 3);
  assert.equal(couple.stageFor(20), 4);
  assert.equal(couple.stageFor(30), 5);

  const first = couple.selectQuestion({ askedCount: 0, mood: 'feliz', intent: 'answer' });
  assert.ok(first.text);
  assert.equal(first.group, 'cariño');

  const numbered = couple.selectQuestion({ askedCount: 4, questionNumber: 42 });
  assert.equal(numbered.text, QUESTIONS[41].text);

  const category = couple.selectQuestion({ askedCount: 15, mood: 'enojado', intent: 'ask_category', group: 'pareja' });
  assert.equal(category.group, 'pareja');
  assert.ok(category.text);
});

test('la sesión de pareja persiste, expira y se detiene', () => {
  const session = coupleDb.startSession(chatJid, { activatedBy: senderJid });
  assert.equal(session.active, true);
  assert.equal(session.mood, 'intermedio');
  assert.equal(session.asked_count, 0);

  coupleDb.updateSession(chatJid, {
    mood: 'feliz',
    stage: 3,
    asked_count: 9,
    last_question: '¿Qué es lo que más admiras de tu pareja?'
  });
  const loaded = coupleDb.getActiveSession(chatJid);
  assert.equal(loaded.mood, 'feliz');
  assert.equal(loaded.asked_count, 9);
  assert.equal(loaded.last_question, '¿Qué es lo que más admiras de tu pareja?');

  // Un humor inválido no debe romper la actualización ni cambiar el guardado.
  coupleDb.updateSession(chatJid, { mood: 'eufórico', asked_count: 10 });
  const stillFeliz = coupleDb.getActiveSession(chatJid);
  assert.equal(stillFeliz.mood, 'feliz');
  assert.equal(stillFeliz.asked_count, 10);

  coupleDb.updateSession(chatJid, { expires_at: Date.now() - 1000 });
  assert.equal(coupleDb.getActiveSession(chatJid), null);

  coupleDb.startSession(chatJid, { activatedBy: senderJid });
  assert.equal(coupleDb.stopSession(chatJid), true);
  assert.equal(coupleDb.getActiveSession(chatJid), null);
});

test('Botsito inicia, responde de forma cariñosa y se despide', async () => {
  const sent = [];
  const sock = {
    user: { id: '5299999999999@s.whatsapp.net' },
    async sendPresenceUpdate() {},
    async sendMessage(remoteJid, payload) {
      sent.push({ remoteJid, payload });
      return { key: { id: `sent-${sent.length}` } };
    }
  };
  const message = {
    key: { id: 'couple-1', remoteJid: chatJid, fromMe: false },
    message: { conversation: 'hola' }
  };

  const started = couple.startChat({ chatJid, activatedBy: senderJid });
  assert.match(started.text, /BOTSITO/);
  assert.ok(started.question.text);

  const reply = await couple.handlePassive({
    sock,
    message,
    text: 'te quiero mucho, son lo mejor',
    chatJid,
    senderJids: [senderJid],
    delay: false
  });
  assert.equal(reply.handled, true);
  assert.equal(reply.mood, 'feliz');
  assert.equal(sent.length, 1);
  assert.match(sent[0].payload.text, /Botsito/);

  const goodbye = couple.stopChat(chatJid);
  assert.match(goodbye, /Botsito/);
  assert.equal(coupleDb.getActiveSession(chatJid), null);
  couple.resetRuntime(chatJid);
});
