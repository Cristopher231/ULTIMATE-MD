'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, cleanup } = require('./helpers');
const { loadCommands, listCommands } = require('../src/lib/commandRegistry');
const { sanitizeReply } = require('../src/utils/text');
const { splitForWhatsApp } = require('../src/lib/commandHelpers');
const style = require('../src/lib/style');
const couple = require('../src/services/couple');

test.before(setup);
test.after(cleanup);

test('los comandos secretos existen pero nunca aparecen en el menú público', async () => {
  const registry = loadCommands({ force: true });
  const publicCommands = listCommands({ includeHidden: false });
  const publicNames = publicCommands.map((command) => command.name);

  for (const name of ['menucr', 'mc']) {
    assert.equal(publicNames.includes(name), false, `${name} no debe estar en el menú público`);
    const command = registry.get(name);
    assert.ok(command, `Falta el comando ${name}`);
    assert.equal(command.category, 'secret');
    assert.equal(command.hidden, true);
    assert.equal(command.primaryOnly, true);
    assert.equal(command.ownerOnly, true);
    assert.equal(command.essential, true);
  }

  assert.equal(registry.get('menumc').name, 'menucr');
  assert.equal(registry.get('menucm').name, 'menucr');
  for (const alias of ['botsito', 'cmbot', 'botcm', 'botmc']) {
    assert.equal(registry.get(alias).name, 'mc');
  }

  const output = [];
  const ctx = {
    commands: publicCommands,
    isOwner: true,
    isGroup: false,
    usedPrefix: '#',
    args: [],
    argsText: '',
    async reply(text) {
      output.push(text);
    },
    async send(text) {
      output.push(text);
    }
  };
  for (const name of ['menu', 'menu2', 'allmenu', 'help']) {
    output.length = 0;
    await registry.get(name).execute(ctx);
    const menuText = output.join('\n');
    assert.doesNotMatch(menuText, /menucr|menumc|menucm/i, `${name} no debe mostrar el menú privado`);
    assert.doesNotMatch(menuText, /\bbotsito\b/i, `${name} no debe mostrar el bot privado`);
    assert.doesNotMatch(menuText, /#mc\b/i, `${name} no debe mostrar comandos privados`);
  }

  ctx.args = ['menucr'];
  output.length = 0;
  await registry.get('help').execute(ctx);
  assert.match(output.join('\n'), /No encontré el comando/);

  const secret = couple.secretMenu('#');
  assert.match(secret, /#menucr|#mc/);
  assert.match(secret, /botsito/i);
});

test('el handler ignora comandos privados de no propietarios y solo responde al principal', async () => {
  const owners = require('../src/database/owners');
  const { handleIncomingMessage } = require('../src/handlers/message');
  const primaryJid = '5210000000010@s.whatsapp.net';
  const otherJid = '5210000000011@s.whatsapp.net';
  owners.ensurePrimaryOwner(primaryJid, 'Prueba');

  const sent = [];
  const sock = {
    sent,
    user: { id: '5299999999999@s.whatsapp.net' },
    async sendMessage(remoteJid, payload, options) {
      sent.push({ remoteJid, payload, options });
      return { key: { id: `sent-${sent.length}` } };
    }
  };
  const messageFor = (text, remoteJid, id) => ({
    key: { id, remoteJid, fromMe: false },
    message: { conversation: text },
    pushName: 'Prueba'
  });

  await handleIncomingMessage(sock, messageFor('#menucr', otherJid, 'secret-deny-1'));
  await handleIncomingMessage(sock, messageFor('#botsito', otherJid, 'secret-deny-2'));
  assert.equal(sent.length, 0, 'Un no propietario no debe recibir respuesta');

  await handleIncomingMessage(sock, messageFor('#menucr', primaryJid, 'secret-allow-1'));
  assert.equal(sent.length, 1);
  assert.match(sent[0].payload.text, /Menú privado|BOTSITO/);
});

test('sanitizeReply limpia espacios, saltos excesivos y caracteres invisibles', () => {
  assert.equal(sanitizeReply('\n\nhola   \r\nmundo\n\n\n'), 'hola\nmundo');
  assert.equal(sanitizeReply('uno  \n\n\n\ndos'), 'uno\n\n\ndos');
  assert.equal(sanitizeReply('texto\u200Bcon\uFEFFbasura'), 'textoconbasura');
});

test('splitForWhatsApp divide sin superar el límite y sin cortar líneas', () => {
  const lines = Array.from({ length: 300 }, (_, index) => `▸ Línea ${index} con contenido suficiente.`);
  const text = lines.join('\n');
  const chunks = splitForWhatsApp(text, 3200);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 3200, `Bloque de ${chunk.length} caracteres`);
    assert.equal(chunk.startsWith('\n'), false);
    assert.equal(chunk.endsWith('\n'), false);
  }
  assert.equal(chunks.join('\n'), text);
  assert.deepEqual(splitForWhatsApp('corto'), ['corto']);
  assert.deepEqual(splitForWhatsApp('   '), []);
});

test('el formato móvil no usa cajas de doble línea', () => {
  const box = style.box('TÍTULO', ['uno', 'dos'], 'pie');
  assert.ok(box.startsWith('*TÍTULO*'));
  assert.doesNotMatch(box, /[│╭╮╰╯]/);
  assert.match(box, /uno/);
  assert.match(box, /pie/);
});
