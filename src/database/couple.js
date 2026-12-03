'use strict';

const { getDb, nowIso } = require('./index');

const MOODS = ['feliz', 'intermedio', 'triste', 'enojado', 'mal'];
const DEFAULT_DURATION_MS = 90 * 60 * 1000;

function hydrate(row) {
  if (!row) return null;
  return {
    ...row,
    active: Boolean(row.active),
    stage: Number(row.stage) || 1,
    asked_count: Number(row.asked_count) || 0,
    last_user_at: Number(row.last_user_at) || 0,
    last_bot_at: Number(row.last_bot_at) || 0,
    expires_at: Number(row.expires_at) || 0,
    mood: MOODS.includes(row.mood) ? row.mood : 'intermedio'
  };
}

function purgeExpired() {
  getDb()
    .prepare('UPDATE couple_sessions SET active = 0, updated_at = ? WHERE active = 1 AND expires_at <= ?')
    .run(nowIso(), Date.now());
}

function getSession(chatJid) {
  const jid = String(chatJid || '').trim();
  if (!jid) return null;
  purgeExpired();
  return hydrate(getDb().prepare('SELECT * FROM couple_sessions WHERE chat_jid = ?').get(jid));
}

function getActiveSession(chatJid) {
  const session = getSession(chatJid);
  return session && session.active && session.expires_at > Date.now() ? session : null;
}

function startSession(chatJid, { activatedBy = null, durationMs = DEFAULT_DURATION_MS } = {}) {
  const jid = String(chatJid || '').trim();
  if (!jid) throw new Error('El chat del bot de pareja no es válido.');
  const now = nowIso();
  const expiresAt = Date.now() + Math.max(5 * 60 * 1000, Number(durationMs) || DEFAULT_DURATION_MS);
  getDb()
    .prepare(
      `INSERT INTO couple_sessions
         (chat_jid, active, mood, stage, asked_count, last_question, last_user_at, last_bot_at, activated_by, created_at, updated_at, expires_at)
       VALUES (?, 1, 'intermedio', 1, 0, NULL, 0, 0, ?, ?, ?, ?)
       ON CONFLICT(chat_jid) DO UPDATE SET
         active = 1,
         mood = 'intermedio',
         stage = 1,
         asked_count = 0,
         last_question = NULL,
         last_user_at = 0,
         last_bot_at = 0,
         activated_by = excluded.activated_by,
         updated_at = excluded.updated_at,
         expires_at = excluded.expires_at`
    )
    .run(jid, activatedBy, now, now, expiresAt);
  return getActiveSession(jid);
}

function stopSession(chatJid) {
  const jid = String(chatJid || '').trim();
  if (!jid) return false;
  const result = getDb()
    .prepare('UPDATE couple_sessions SET active = 0, updated_at = ? WHERE chat_jid = ? AND active = 1')
    .run(nowIso(), jid);
  return Number(result.changes) > 0;
}

function updateSession(chatJid, fields = {}) {
  const jid = String(chatJid || '').trim();
  if (!jid) return null;
  const allowed = new Set([
    'active',
    'mood',
    'stage',
    'asked_count',
    'last_question',
    'last_user_at',
    'last_bot_at',
    'expires_at'
  ]);
  const payload = { ...fields };
  // Se valida el humor antes de construir el UPDATE para no enviar valores
  // inválidos a SQLite ni mutar el objeto del llamador.
  if (payload.mood !== undefined && !MOODS.includes(payload.mood)) delete payload.mood;
  const entries = Object.entries(payload).filter(([key]) => allowed.has(key));
  if (!entries.length) return getSession(jid);

  if (payload.active !== undefined) entries.push(['active', payload.active ? 1 : 0]);

  const unique = new Map(entries);
  const assignments = [...unique.keys()].map((key) => `${key} = ?`);
  const values = [...unique.values()];
  getDb()
    .prepare(`UPDATE couple_sessions SET ${assignments.join(', ')}, updated_at = ? WHERE chat_jid = ?`)
    .run(...values, nowIso(), jid);
  return getSession(jid);
}

function listActiveSessions() {
  purgeExpired();
  return getDb()
    .prepare('SELECT * FROM couple_sessions WHERE active = 1 AND expires_at > ? ORDER BY updated_at DESC')
    .all(Date.now())
    .map(hydrate);
}

module.exports = {
  MOODS,
  DEFAULT_DURATION_MS,
  getSession,
  getActiveSession,
  startSession,
  stopSession,
  updateSession,
  listActiveSessions,
  purgeExpired
};
