'use strict';

const owners = require('../../database/owners');
const settings = require('../../database/settings');
const couple = require('../../services/couple');
const { isGroupJid } = require('../../utils/jid');
const { parseGroupJid } = require('../../utils/validate');

function primaryDmJid() {
  const primary = owners.getPrimaryOwner();
  if (!primary) return '';
  return primary.jids.find((jid) => /@s\.whatsapp\.net$/i.test(jid)) || primary.jid;
}

async function sendPrivate(ctx, text) {
  const target = primaryDmJid();
  if (!target) return false;
  try {
    await ctx.sock.sendMessage(target, { text });
    return true;
  } catch (error) {
    ctx.logger.warn(`No se pudo enviar el mensaje privado: ${error.message}`);
    return false;
  }
}

async function ownerNotice(ctx, text) {
  if (!ctx.isGroup) {
    await ctx.reply(text);
    return;
  }
  await sendPrivate(ctx, text);
}

const menucr = {
  name: 'menucr',
  aliases: ['menumc', 'menucm'],
  category: 'secret',
  description: 'Abre el menú privado de Botsito.',
  usage: '#menucr',
  hidden: true,
  ownerOnly: true,
  primaryOnly: true,
  essential: true,
  cooldown: 0,
  async execute(ctx) {
    const text = couple.secretMenu(settings.getActivePrefix());
    if (!ctx.isGroup) {
      await ctx.reply(text);
      return;
    }
    // En grupos nunca se muestra el menú secreto: se envía solo al DM del
    // propietario principal. Si falla, se guarda en el log y no se revela nada.
    await sendPrivate(ctx, text);
  }
};

const mc = {
  name: 'mc',
  aliases: ['botsito', 'cmbot', 'botcm', 'botmc'],
  category: 'secret',
  description: 'Despierta o duerme a Botsito en este chat.',
  usage: '#mc [off] [grupo@g.us]',
  hidden: true,
  ownerOnly: true,
  primaryOnly: true,
  essential: true,
  cooldown: 0,
  async execute(ctx) {
    const tokens = (ctx.args || []).slice();
    const action = String(tokens[0] || '').toLowerCase();
    const isOff = ['off', 'stop', 'cerrar', 'apagar', 'dormir'].includes(action);
    const groupToken = tokens.find((token) => isGroupJid(token));
    const targetGroup = parseGroupJid(groupToken || '');
    const targetChat = targetGroup || ctx.chatJid;

    if (targetGroup && !targetGroup.endsWith('@g.us')) {
      await ownerNotice(ctx, '❌ El JID del grupo no es válido.');
      return;
    }

    if (isOff) {
      const goodbye = couple.stopChat(targetChat);
      if (!goodbye) {
        await ownerNotice(ctx, 'ℹ️ Botsito no está despierto en ese chat.');
        return;
      }
      if (targetChat === ctx.chatJid) {
        await ctx.reply(goodbye);
      } else {
        try {
          await ctx.sock.sendMessage(targetChat, { text: goodbye });
          await ctx.reply(`📩 Botsito se despidió en ${targetChat}.`);
        } catch (error) {
          ctx.logger.warn(`No se pudo despedir a Botsito en ${targetChat}: ${error.message}`);
          await ownerNotice(ctx, `❌ No pude escribir en ${targetChat}. Verifica que el bot siga en ese grupo.`);
        }
      }
      return;
    }

    let result = couple.resumeChat({ chatJid: targetChat });
    if (!result) {
      result = couple.startChat({ chatJid: targetChat, activatedBy: ctx.senderJid });
    }

    if (targetChat === ctx.chatJid) {
      await ctx.reply(result.text);
      return;
    }

    try {
      await ctx.sock.sendMessage(targetChat, { text: result.text });
      await ctx.reply(`💞 Botsito despertó en ${targetChat}.`);
    } catch (error) {
      ctx.logger.warn(`No se pudo activar a Botsito en ${targetChat}: ${error.message}`);
      await ownerNotice(ctx, `❌ No pude escribir en ${targetChat}. Verifica que el bot siga en ese grupo.`);
    }
  }
};

module.exports = [menucr, mc];
