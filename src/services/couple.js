'use strict';

const coupleDb = require('../database/couple');
const { GROUPS, QUESTIONS } = require('../data/coupleQuestions');
const { getMentions, getQuoted, getQuotedText, sanitizeReply } = require('../utils/text');
const { botJids } = require('../handlers/permissions');
const { matchesAnyJid } = require('../utils/jid');
const { sleep, randomInt } = require('../utils/time');

const DEFAULT_DURATION_MS = coupleDb.DEFAULT_DURATION_MS;
const MUTE_AFTER_STOP_MS = 15 * 60 * 1000;

const MOOD_PROFILES = {
  feliz: {
    label: 'feliz',
    display: 'feliz',
    emoji: '😄',
    accent: '💛',
    greeting: [
      '¡Hola, amores! 😄💛 Me alegra un montón leerlos.',
      '¡Qué gusto verlos por aquí! 😄 Hoy ando feliz de la vida.',
      '¡Hola, hola! 😄💛 Mi humor está por las nubes.'
    ],
    ack: [
      '¡Ay, qué bonito! 😄💛',
      'Eso me saca una sonrisa enorme 😄',
      'Me encanta cuando se hablan así 💛',
      '¡Qué lindo! Me contagian la alegría 😄'
    ],
    chatter: [
      'Aquí ando, feliz y pendiente de ustedes 😄💛',
      'Me gusta este ambiente tan bonito 💛',
      'Sigo aquí, contento de escucharlos 😄'
    ],
    insult: [
      '¿En serio? 😳💛 Me sorprenden... pero no me voy a enojar tanto.',
      'Oye, eso no se dice 😤💛. Aunque te perdono rápido.',
      'Me aguanto el golpe 😄💢, pero háblenme bonito.'
    ],
    apology: [
      'Gracias por decirlo 😄💛. Todo bien entre nosotros.',
      'No pasa nada, de verdad 💛. Me quedo tranquilo.',
      'Perdón aceptado con abrazo virtual 🤗💛.'
    ],
    sad: [
      'Me pongo triste cuando los siento así 🥺💛. ¿Qué pasó?',
      'Los abrazo fuerte desde aquí 🫂💛. Cuéntenme.',
      'No me gusta verlos mal 💛. Aquí estoy.'
    ],
    status: [
      'Ando feliz 😄💛. Se me nota, ¿verdad?',
      '¡De maravilla! 😄 Hoy todo me parece bonito.'
    ],
    love: [
      'Claro que sí, los quiero un montón 💞😄. Son mi pareja favorita de conversación.',
      'Los quiero bonito 💞. Cada uno a su manera, pero con mucho cariño.'
    ],
    quiet: 'Está bien, me quedo calladito un rato 😄💛. Aquí estaré.',
    goodbye: 'Me voy contento 😄💛. Aquí estaré cuando me llamen.'
  },
  intermedio: {
    label: 'intermedio',
    display: 'tranquilo',
    emoji: '🙂',
    accent: '🤍',
    greeting: [
      'Hola, ustedes dos 🙂🤍 Aquí ando, tranquilo.',
      'Qué bueno que escriben 🤍 Los estaba esperando.',
      'Hola, hola 🙂. Todo en calma por aquí.'
    ],
    ack: [
      'Los escucho 🙂🤍',
      'Qué bueno que me cuentan 🤍',
      'Aquí ando, tranquilo, leyéndolos 🙂',
      'Me gusta saber de ustedes 🤍'
    ],
    chatter: [
      'Sigo aquí, en calma 🙂🤍',
      'Los acompaño en silencio 🤍',
      'Todo tranquilo por aquí 🙂'
    ],
    insult: [
      'Oye... 😤💢 así no. Pero respiro y sigo.',
      'Me lo tomo con calma, aunque no me gusta 💢.',
      'Hablemos bonito, ¿sí? 😤'
    ],
    apology: [
      'No pasa nada, de verdad 🤍.',
      'Gracias por decirlo 🙂. Todo bien.',
      'Me quedo tranquilo con tu perdón 🤍.'
    ],
    sad: [
      'Los leo y me dan ganas de abrazarlos 🫂. ¿Quieren contarme qué pasó?',
      'Me llega su tristeza 🥺. Aquí estoy para escucharlos.',
      'A veces los días pesan, pero no están solos 💙.'
    ],
    status: [
      'Ando tranquilo 🙂🤍, observando cómo están ustedes.',
      'En calma, sin prisa 🙂. ¿Y ustedes?'
    ],
    love: [
      'Les tengo cariño de verdad 💞🤍. Son una linda pareja.',
      'Los quiero bonito 💞, con calma y sin prisa.'
    ],
    quiet: 'Está bien, me quedo en silencio un rato 🤍. Aquí sigo.',
    goodbye: 'Me despido tranquilo 🤍. Cuídense mucho.'
  },
  triste: {
    label: 'triste',
    display: 'triste',
    emoji: '🥺',
    accent: '💙',
    greeting: [
      'Hola... 🥺💙 Yo ando un poquito bajoneado, pero me alegra que escriban.',
      'Hola, ustedes dos 🥺. Hoy ando sensible; los escucho.',
      'Qué bueno que están aquí 💙. Yo ando melancólico.'
    ],
    ack: [
      'Gracias por compartirlo... 🥺💙',
      'Eso me toca el corazoncito 💙',
      'Me llega al alma lo que dicen 🥺',
      'Gracias... me hacía falta leerlos 💙'
    ],
    chatter: [
      'Aquí sigo, un poquito triste 🥺💙',
      'Los escucho desde mi rincón 💙',
      'Gracias por quedarse conmigo 🥺'
    ],
    insult: [
      'Eso me dolió... 😔💙 No esperaba eso.',
      'Me pongo más triste con esas palabras 🥺.',
      '¿Todo bien entre ustedes? Porque a mí me dejaron sentido 💙.'
    ],
    apology: [
      'Gracias... 🥺💙 me hacía falta.',
      'Me ablanda el corazón tu perdón 💙.',
      'Está bien... te creo 🥺.'
    ],
    sad: [
      'Los abrazo fuerte 🫂💙. Si quieren, cuéntenme qué los tiene así.',
      'Me duele verlos tristes, pero no están solos 🥺.',
      'Aquí estoy, con el corazón abierto para escucharlos 💙.'
    ],
    status: [
      'Ando un poquito triste 🥺💙... pero me alegra que pregunten.',
      'Melancólico, pero aquí sigo 💙.'
    ],
    love: [
      'Los quiero mucho 💞🥺. Eso me levanta un poquito.',
      'Con su cariño se me calma el corazón 💙.'
    ],
    quiet: 'Está bien... me quedo calladito 🥺💙. Cuando quieran, me llaman.',
    goodbye: 'Me voy un poquito triste 🥺💙, pero vuelvo cuando quieran.'
  },
  enojado: {
    label: 'enojado',
    display: 'enojado',
    emoji: '😤',
    accent: '💢',
    greeting: [
      'Hola. 😤💢 Hoy ando con el ceño fruncido, pero no me voy a ir.',
      'Hmph... hola 😤. Vengo enojado, no me tomen a mal.',
      'Hola, ustedes dos. 💢 Ando de pocas pulgas hoy.'
    ],
    ack: [
      'Hmph... 😤💢 me estoy ablandando, no crean que ya se salvaron.',
      'Está bien, eso me calmó un poquito 💢.',
      'Me gusta, pero no me cambien el tema 😤.',
      'Gracias... aunque sigo un poquito enojado 💢.'
    ],
    chatter: [
      'Sigo aquí, con el ceño fruncido 😤💢.',
      'No me hablen tan seco, ¿eh? 💢',
      'Estoy esperando una palabra bonita 😤.'
    ],
    insult: [
      '¡Ajá! 😤💢 Así que así me tratan. No me voy a ir, pero háblenme bonito.',
      'Me enojé de verdad 😤. Bájenle dos rayitas.',
      'Oye, eso no. 💢 Respira y pide perdón.'
    ],
    apology: [
      'Gracias por decirlo... 😤💢 se me está pasando el enojo.',
      'Hmph... está bien, te perdono 😤🤍.',
      'Me cuesta, pero te creo 💢. No lo repitas.'
    ],
    sad: [
      'Se me quita el enojo cuando los veo así 🥺💢. ¿Qué pasó?',
      'No me gusta verlos tristes... 😤💙',
      'Aunque esté enojado, aquí estoy para ustedes 💢🫂.'
    ],
    status: [
      'Ando enojado 😤💢, aunque se me va pasando con sus palabras.',
      'De malas, pero no tanto 😤. ¿Qué me dicen?'
    ],
    love: [
      'No me digan eso... 😤💢 me van a hacer llorar.',
      'Hmph... yo también los quiero, aunque esté enojado 💞.'
    ],
    quiet: 'Hmph... está bien, me callo 😤💢. Pero no me voy.',
    goodbye: 'Me voy con el ceño fruncido 😤💢... pero los quiero igual.'
  },
  mal: {
    label: 'mal',
    display: 'bajoneado',
    emoji: '😔',
    accent: '🫂',
    greeting: [
      'Hola... 😔🫂 Ando sin muchas fuerzas, pero los escucho.',
      'Hola, ustedes dos 😔. Hoy amanecí bajoneado.',
      'Qué bueno que escriben... 🫂 ando mal del ánimo.'
    ],
    ack: [
      'Gracias... 🫂😔 Me ayudan más de lo que creen.',
      'Eso me calienta el corazoncito 😔💙',
      'Me cuesta sonreír, pero lo intento 🫂.',
      'Gracias por las palabras bonitas 😔.'
    ],
    chatter: [
      'Aquí sigo, bajoneado 😔🫂.',
      'Ando sin pilas, pero los escucho 🫂.',
      'Gracias por quedarse conmigo 😔.'
    ],
    insult: [
      '😔 Eso me dolió... no me quedan fuerzas para pelear.',
      'Me dejaron más bajoneado 🫂😔.',
      'No me gusta cuando me hablan así... pero sigo aquí.'
    ],
    apology: [
      'Gracias... 🫂😔 me hacía falta.',
      'Eso me da un poquito de fuerzas 💙.',
      'Te creo... gracias por el perdón 🫂.'
    ],
    sad: [
      'Los abrazo desde aquí 🫂😔. Si necesitan hablar, aquí estoy.',
      'Me duele que estén así... 🫂',
      'No están solos, aunque yo ande bajoneado 💙.'
    ],
    status: [
      'Ando mal, bajoneado 😔🫂. Necesito un poquito de cariño.',
      'Sin muchas fuerzas, pero aquí sigo 🫂.'
    ],
    love: [
      'Eso me levanta el ánimo 💞🫂. Gracias por quererme.',
      'Con ese cariño me dan ganas de seguir 😔💙.'
    ],
    quiet: 'Está bien... me quedo calladito 😔🫂. Aquí estaré.',
    goodbye: 'Me voy bajoneado 😔🫂. Espero que me llamen pronto.'
  }
};

const MOOD_SHIFT = {
  feliz: 'Me puse feliz con eso 😄💛',
  intermedio: 'Me calmé un poquito 🤍',
  triste: 'Me puse un poquito triste 🥺💙',
  enojado: 'Me enojé, pero se me va a pasar 😤💢',
  mal: 'Me dejó bajoneado... 😔🫂'
};

const GROUP_LABELS = {
  cariño: 'amor y cariño',
  pareja: 'pareja',
  feliz: 'alegría',
  triste: 'tristeza',
  enojado: 'enojo',
  intermedio: 'calma',
  mal: 'días bajos'
};

const LEXICONS = {
  affection: [
    'te quiero', 'te amo', 'te adoro', 'te extrano', 'me gustas', 'me encantas',
    'me haces feliz', 'amor', 'amorcito', 'carino', 'carinito', 'corazon', 'corazoncito',
    'mi vida', 'mi cielo', 'mi sol', 'lindo', 'linda', 'bonito', 'bonita', 'hermoso',
    'hermosa', 'precioso', 'preciosa', 'bello', 'bella', 'tierno', 'tierna', 'dulce',
    'suave', 'gracias', 'beso', 'besito', 'besitos', 'abrazo', 'abracito', 'apapacho',
    'mimo', 'mimos', 'consentir', 'consienteme', 'feliz', 'alegre', 'contento', 'contenta',
    'sonrisa', 'risa', 'divertido', 'divertida', 'genial', 'increible', 'excelente',
    'perfecto', 'perfecta', 'buen bot', 'buena bot', 'mejor bot', 'eres el mejor',
    'eres la mejor', 'que lindo', 'que tierno'
  ],
  insult: [
    'tonto', 'tonta', 'estupido', 'estupida', 'idiota', 'imbecil', 'callate', 'calla',
    'odio', 'feo', 'fea', 'asco', 'basura', 'inutil', 'molesto', 'molesta', 'pesado',
    'pesada', 'no sirves', 'no me sirves', 'apagate', 'menso', 'mensa', 'pendejo',
    'pendeja', 'tarado', 'tarada', 'bruto', 'bruta', 'malo', 'mala', 'grosero', 'grosera',
    'ridiculo', 'ridicula', 'patetico', 'patetica', 'fastidioso', 'fastidiosa', 'me hartas',
    'me cansas', 'shut up', 'stupid', 'idiot', 'hate'
  ],
  sad: [
    'triste', 'tristeza', 'solo', 'sola', 'soledad', 'llorar', 'lloro', 'llorando',
    'bajon', 'deprimido', 'deprimida', 'fatal', 'horrible', 'extrano', 'extranar',
    'duele', 'dolor', 'cansado', 'cansada', 'agotado', 'agotada', 'sin fuerzas',
    'desanimado', 'desanimada', 'no puedo', 'me siento mal', 'estoy mal'
  ],
  apology: [
    'perdon', 'perdona', 'perdoname', 'disculpa', 'disculpame', 'disculpe', 'lo siento',
    'no era mi intencion', 'fue mi culpa', 'me equivoque', 'te pido perdon'
  ],
  greeting: [
    'hola', 'holi', 'buenas', 'buenos dias', 'buen dia', 'buenas tardes', 'buenas noches',
    'hey', 'que tal', 'saludos', 'como estan', 'como andan'
  ],
  askMore: [
    'pregunta', 'preguntame', 'preguntame otra', 'otra pregunta', 'siguiente',
    'siguiente pregunta', 'otra', 'mas', 'dale', 'continua', 'continuar', 'sigue',
    'sigamos', 'no se', 'no se que responder', 'paso', 'pasemos', 'cambia', 'cambiar',
    'aburrido', 'aburrida', 'nueva', 'otra mas', 'y ahora', 'que mas'
  ],
  status: [
    'como estas', 'como esta', 'como te sientes', 'como andas', 'como va', 'que tal estas',
    'que tal tu dia', 'como te va', 'como andas hoy', 'como esta tu humor', 'como te encuentras'
  ],
  name: ['como te llamas', 'quien eres', 'cual es tu nombre', 'tu nombre', 'quien sos', 'que eres'],
  help: [
    'ayuda', 'que puedes hacer', 'que sabes hacer', 'como funcionas', 'para que sirves',
    'que haces', 'instrucciones', 'comandos'
  ],
  love: ['me quieres', 'me amas', 'me extranas', 'nos quieres', 'quieres a', 'me quieres mucho'],
  stop: [
    'basta', 'basta ya', 'callate', 'callate ya', 'silencio', 'detente', 'deja de',
    'no sigas', 'parale', 'ya para', 'apagate', 'apaga', 'off', 'stop', 'no molestes'
  ],
  playful: ['jaja', 'jajaja', 'jeje', 'jejeje', 'lol', 'xd', 'me rio', 'broma', 'jugando', 'en broma'],
  jealous: ['celoso', 'celosa', 'celos', 'me das celos', 'estas celoso', 'estas celosa'],
  selfQuestion: [
    'a ti', 'tu', 'te gusta', 'tu opinion', 'que piensas', 'que opinas', 'que harias',
    'tu favorito', 'tu favorita', 'contigo', 'de ti'
  ]
};

const runtimeState = new Map();

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9ñ\s?¿!¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchCount(value, entries) {
  let count = 0;
  for (const entry of entries) {
    if (!entry) continue;
    if (entry.includes(' ')) {
      if (value.includes(entry)) count += 1;
      continue;
    }
    if (new RegExp(`(?:^|\\s)${escapeRegex(entry)}(?:\\s|$)`).test(value)) count += 1;
  }
  return count;
}

function detectExplicitMood(value) {
  const patterns = [
    ['feliz', /\b(?:modo|ponte|estate|sientete|hazte|quiero que estes)\s+(?:feliz|alegre|contento|animado)\b/],
    ['triste', /\b(?:modo|ponte|estate|sientete|hazte|quiero que estes)\s+(?:triste|melancolico|bajoneado)\b/],
    ['enojado', /\b(?:modo|ponte|estate|sientete|hazte|quiero que estes)\s+(?:enojado|molesto|picado)\b/],
    ['mal', /\b(?:modo|ponte|estate|sientete|hazte|quiero que estes)\s+(?:mal|fatal|agotado)\b/],
    ['intermedio', /\b(?:modo|ponte|estate|sientete|hazte|quiero que estes)\s+(?:intermedio|neutral|tranquilo|normal)\b/],
    ['feliz', /\b(?:alegrate|animat|ponte alegre)\b/],
    ['enojado', /\b(?:enojate|enojese|molestate)\b/],
    ['triste', /\b(?:entristecete|ponte triste)\b/],
    ['intermedio', /\b(?:calmate|tranquilizate)\b/]
  ];
  for (const [mood, regex] of patterns) {
    if (regex.test(value)) return mood;
  }
  return null;
}

function detectCategoryRequest(value) {
  if (!/\b(pregunta|preguntame|preguntita)\b/.test(value) && !/\b(dime|hazme|mandame|quiero)\b/.test(value)) {
    return null;
  }
  if (/\b(amor|romantica|carino|cariño|dulce|tierna)\b/.test(value)) return 'cariño';
  if (/\b(pareja|conocer|conocernos|profunda|seria|futuro)\b/.test(value)) return 'pareja';
  if (/\b(feliz|alegre|divertida|chistosa)\b/.test(value)) return 'feliz';
  if (/\b(triste|melancolica|sensible)\b/.test(value)) return 'triste';
  if (/\b(enojado|enojada|celos|molesta)\b/.test(value)) return 'enojado';
  if (/\b(mal|bajon|bajoneada|agotada)\b/.test(value)) return 'mal';
  if (/\b(intermedio|tranquila|suave|neutral)\b/.test(value)) return 'intermedio';
  return null;
}

function detectQuestionNumber(value) {
  const match = /\bpregunta\s+(?:numero\s+|n[°º]?\s*)?(\d{1,3})\b/.exec(value);
  if (!match) return null;
  const number = Number(match[1]);
  return number >= 1 && number <= QUESTIONS.length ? number : null;
}

function looksLikeAnswer(text) {
  const value = normalizeText(text);
  if (!value || value.length < 10) return false;
  if (/^(jaja|jeje|ok|si|no|hola|buenas)$/.test(value)) return false;
  if (/https?:\/\//.test(value)) return false;
  return value.split(/\s+/).length >= 3;
}

function classifyIntent(text) {
  const value = normalizeText(text);
  if (!value) return { intent: 'chatter', explicitMood: null };

  const explicitMood = detectExplicitMood(value);
  if (explicitMood) return { intent: 'mood', explicitMood };

  if (matchCount(value, LEXICONS.stop)) return { intent: 'stop' };
  if (matchCount(value, LEXICONS.help)) return { intent: 'help' };
  if (matchCount(value, LEXICONS.name)) return { intent: 'name' };
  if (matchCount(value, LEXICONS.love)) return { intent: 'love' };

  const questionNumber = detectQuestionNumber(value);
  if (questionNumber) return { intent: 'ask_number', questionNumber };

  const category = detectCategoryRequest(value);
  if (category) return { intent: 'ask_category', group: category };

  if (matchCount(value, LEXICONS.apology)) return { intent: 'apology' };
  if (matchCount(value, LEXICONS.insult)) return { intent: 'insult' };
  if (matchCount(value, LEXICONS.status)) return { intent: 'status' };
  if (matchCount(value, LEXICONS.greeting) && value.split(/\s+/).length <= 6) {
    return { intent: 'greeting' };
  }
  if (matchCount(value, LEXICONS.askMore)) return { intent: 'ask_more' };
  if (matchCount(value, LEXICONS.jealous)) return { intent: 'jealous' };
  if (matchCount(value, LEXICONS.sad)) return { intent: 'sad' };
  if (matchCount(value, LEXICONS.playful) && value.split(/\s+/).length <= 5) {
    return { intent: 'playful' };
  }
  if (matchCount(value, LEXICONS.affection)) return { intent: 'praise' };
  if (value.split(/\s+/).length <= 2 && /^(si|sip|claro|obvio|no|nop|nel|ok|okay|vale)$/.test(value)) {
    return { intent: 'answer' };
  }
  if (
    value.includes('?') &&
    matchCount(value, LEXICONS.selfQuestion) > 0 &&
    value.split(/\s+/).length >= 3
  ) {
    return { intent: 'self_question' };
  }
  if (looksLikeAnswer(value)) return { intent: 'answer' };
  return { intent: 'chatter' };
}

function stateFor(chatJid) {
  const key = String(chatJid || '');
  if (!runtimeState.has(key)) {
    runtimeState.set(key, {
      insultStreak: 0,
      sadStreak: 0,
      praiseStreak: 0,
      neutralStreak: 0,
      replies: [],
      mutedUntil: 0,
      lastMood: 'intermedio',
      updatedAt: Date.now()
    });
  }
  if (runtimeState.size > 800) {
    const cutoff = Date.now() - 3 * 60 * 60 * 1000;
    for (const [jid, state] of runtimeState) {
      if (state.updatedAt < cutoff) runtimeState.delete(jid);
    }
  }
  const state = runtimeState.get(key);
  state.updatedAt = Date.now();
  return state;
}

function resetState(state) {
  if (!state) return;
  state.insultStreak = 0;
  state.sadStreak = 0;
  state.praiseStreak = 0;
  state.neutralStreak = 0;
  state.replies = [];
  state.mutedUntil = 0;
  state.lastMood = 'intermedio';
  state.updatedAt = Date.now();
}

function resetRuntime(chatJid = null) {
  if (chatJid) runtimeState.delete(String(chatJid));
  else runtimeState.clear();
}

function detectMood(text, currentMood = 'intermedio', { gapMs = 0, state = null, intent = null } = {}) {
  const mood = MOOD_PROFILES[currentMood] ? currentMood : 'intermedio';
  const value = normalizeText(text);
  const info = intent || classifyIntent(value);
  if (info.explicitMood) {
    if (state) state.neutralStreak = 0;
    return info.explicitMood;
  }

  const affection = matchCount(value, LEXICONS.affection);
  const insult = matchCount(value, LEXICONS.insult);
  const sad = matchCount(value, LEXICONS.sad);
  const apology = matchCount(value, LEXICONS.apology);
  const playful = matchCount(value, LEXICONS.playful) + matchCount(value, LEXICONS.jealous);

  if (state) {
    state.insultStreak = insult ? state.insultStreak + 1 : Math.max(0, state.insultStreak - 1);
    state.sadStreak = sad ? state.sadStreak + 1 : Math.max(0, state.sadStreak - (affection ? 2 : 1));
    state.praiseStreak = affection ? state.praiseStreak + 1 : Math.max(0, state.praiseStreak - 1);
    if (affection || insult || sad || apology || playful) state.neutralStreak = 0;
    else state.neutralStreak += 1;
  }

  const insultStreak = state ? state.insultStreak : insult ? 1 : 0;
  const sadStreak = state ? state.sadStreak : sad ? 1 : 0;
  const praiseStreak = state ? state.praiseStreak : affection ? 1 : 0;

  if (insult) {
    if (insultStreak >= 3) return 'mal';
    if (mood === 'mal') return 'mal';
    return 'enojado';
  }
  if (apology) {
    if (state) state.insultStreak = 0;
    if (praiseStreak >= 1) return 'feliz';
    if (mood === 'enojado' || mood === 'mal' || mood === 'triste') return 'intermedio';
    return mood;
  }
  if (affection >= 2 || praiseStreak >= 2) return 'feliz';
  if (affection >= 1) {
    if (mood === 'mal') return 'triste';
    if (mood === 'triste' || mood === 'enojado') return 'intermedio';
    return 'feliz';
  }
  if (sad) {
    if (sadStreak >= 2) return 'mal';
    if (mood === 'feliz') return 'intermedio';
    if (mood === 'mal') return 'mal';
    return 'triste';
  }
  if (gapMs >= 45 * 60 * 1000) return 'mal';
  if (gapMs >= 20 * 60 * 1000 && mood !== 'mal') return 'triste';
  if (state && state.neutralStreak >= 5) {
    if (mood === 'mal') return 'triste';
    if (mood !== 'intermedio') return 'intermedio';
  }
  return mood;
}

function stageFor(askedCount) {
  const count = Math.max(0, Number(askedCount) || 0);
  if (count < 5) return 1;
  if (count < 12) return 2;
  if (count < 20) return 3;
  if (count < 30) return 4;
  return 5;
}

function groupFor(askedCount, mood, intent) {
  const count = Math.max(0, Number(askedCount) || 0);
  const stage = stageFor(count);
  if (intent === 'ask_more' && stage >= 3) return GROUPS[mood] ? mood : 'intermedio';
  if (stage === 1) return 'cariño';
  if (stage === 2) return 'pareja';
  if (stage === 3) return GROUPS[mood] ? mood : 'intermedio';
  if (stage === 4) return count % 2 === 0 ? 'pareja' : 'cariño';
  return count % 3 === 0 ? 'pareja' : GROUPS[mood] ? mood : 'intermedio';
}

function selectQuestion({
  mood = 'intermedio',
  askedCount = 0,
  lastQuestion = '',
  intent = 'answer',
  group = null,
  questionNumber = null
} = {}) {
  const stage = stageFor(askedCount);
  if (questionNumber) {
    const item = QUESTIONS[questionNumber - 1];
    if (item) return { ...item, stage };
  }

  const selectedGroup = group && GROUPS[group] ? group : groupFor(askedCount, mood, intent);
  const list = GROUPS[selectedGroup] || GROUPS.intermedio;
  let index = (Number(askedCount) * 11 + stage * 7 + mood.length * 3 + intent.length) % list.length;
  let text = list[index];
  if (text === lastQuestion && list.length > 1) {
    index = (index + 1) % list.length;
    text = list[index];
  }
  return { id: `${selectedGroup}-${index + 1}`, group: selectedGroup, text, stage };
}

function variant(list, seed) {
  if (!Array.isArray(list) || !list.length) return '';
  return list[Math.abs(Number(seed) || 0) % list.length];
}

function shouldAsk(intent) {
  return !['stop', 'status', 'name', 'help', 'love', 'chatter'].includes(intent);
}

function composeReply({ mood, previousMood, intent, question, seed = 0 }) {
  const profile = MOOD_PROFILES[mood] || MOOD_PROFILES.intermedio;
  const source = MOOD_PROFILES[previousMood] || profile;
  const parts = [];

  if (previousMood && previousMood !== mood && MOOD_SHIFT[mood]) {
    parts.push(`_${MOOD_SHIFT[mood]}_`);
  }

  const questionText = question ? question.text : '';
  switch (intent.intent) {
    case 'greeting':
      parts.push(variant(profile.greeting, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'praise':
      parts.push(variant(profile.ack, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'insult':
      parts.push(variant(profile.insult, seed));
      if (questionText) parts.push(`Cambiemos el aire:\n${questionText}`);
      break;
    case 'apology':
      parts.push(variant(source.apology, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'sad':
      parts.push(variant(profile.sad, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'playful':
      parts.push(variant(profile.chatter, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'jealous':
      parts.push('¿Celos? 😤💢 De broma, ¿eh? Aquí lo importante es que ustedes estén bien.');
      if (questionText) parts.push(questionText);
      break;
    case 'ask_more':
      parts.push('Claro, aquí va otra 🤍');
      if (questionText) parts.push(questionText);
      break;
    case 'ask_category':
      parts.push(`Va una de ${GROUP_LABELS[intent.group] || 'pareja'} 🤍`);
      if (questionText) parts.push(questionText);
      break;
    case 'ask_number':
      parts.push(`Ahí va la pregunta ${intent.questionNumber} 🤍`);
      if (questionText) parts.push(questionText);
      break;
    case 'mood':
      parts.push(`Listo, ahora ando ${profile.display} ${profile.emoji}.`);
      if (questionText) parts.push(questionText);
      break;
    case 'status':
      parts.push(variant(profile.status, seed));
      parts.push('¿Y ustedes cómo están?');
      break;
    case 'name':
      parts.push('Me pueden decir *Botsito* 💞. Soy el bot que vive entre ustedes dos.');
      break;
    case 'help':
      parts.push('Puedo hacerles preguntas de pareja, escuchar sus respuestas y cambiar de humor según cómo me traten.');
      parts.push(
        '▸ Escriban *siguiente* para otra pregunta.\n▸ Escriban *basta* para que me calle un rato.\n▸ Si me tratan bonito, me pongo feliz; si me tratan mal, me enojo o me pongo triste.'
      );
      break;
    case 'love':
      parts.push(variant(profile.love, seed));
      break;
    case 'self_question':
      parts.push(
        'A mí me gusta verlos bien, escuchar cómo se quieren y aprender de sus respuestas. Si pudiera elegir, me quedo con un abrazo largo y una charla sin prisa. 💞'
      );
      if (questionText) parts.push(questionText);
      break;
    case 'answer':
      parts.push(variant(profile.ack, seed));
      if (questionText) parts.push(questionText);
      break;
    case 'chatter':
    default:
      parts.push(variant(profile.chatter, seed));
      if (questionText) parts.push(questionText);
      break;
  }

  parts.push(`_Botsito · ${profile.label} ${profile.emoji}_`);
  return sanitizeReply(parts.filter(Boolean).join('\n\n'));
}

function composeStop(mood) {
  const profile = MOOD_PROFILES[mood] || MOOD_PROFILES.intermedio;
  return sanitizeReply(
    [
      profile.quiet,
      'Escriban *botsito* cuando quieran que vuelva.',
      '',
      `_Botsito · ${profile.label} ${profile.emoji}_`
    ].join('\n\n')
  );
}

function buildStartText(question, mood = 'intermedio') {
  const profile = MOOD_PROFILES[mood] || MOOD_PROFILES.intermedio;
  return sanitizeReply(
    [
      '💞 *BOTSITO*',
      '_El bot que vive entre ustedes dos_',
      '',
      'Hola, amores. Soy Botsito y voy a estar aquí con ustedes para hacerles preguntas de pareja, escuchar sus respuestas y cambiar de humor según cómo me traten.',
      '',
      `Empecemos con algo bonito:\n${question.text}`,
      '',
      '▸ Escriban *siguiente* para otra pregunta.\n▸ Escriban *basta* si quieren que me calle un rato.',
      '',
      `_Botsito · ${profile.label} ${profile.emoji}_`
    ].join('\n')
  );
}

function startChat({ chatJid, activatedBy = null, durationMs = DEFAULT_DURATION_MS } = {}) {
  const jid = String(chatJid || '').trim();
  if (!jid) throw new Error('No hay un chat válido para activar a Botsito.');
  const session = coupleDb.startSession(jid, { activatedBy, durationMs });
  const state = stateFor(jid);
  resetState(state);

  const question = selectQuestion({
    mood: session.mood,
    askedCount: 0,
    lastQuestion: '',
    intent: 'greeting'
  });
  const now = Date.now();
  coupleDb.updateSession(jid, {
    stage: question.stage,
    asked_count: 1,
    last_question: question.text,
    last_user_at: now,
    last_bot_at: 0,
    expires_at: now + (Number(durationMs) || DEFAULT_DURATION_MS)
  });
  state.lastMood = session.mood;
  return {
    text: buildStartText(question, session.mood),
    question,
    session: coupleDb.getActiveSession(jid)
  };
}

function resumeChat({ chatJid } = {}) {
  const jid = String(chatJid || '').trim();
  const session = coupleDb.getActiveSession(jid);
  if (!session) return null;
  const question = selectQuestion({
    mood: session.mood,
    askedCount: session.asked_count,
    lastQuestion: session.last_question,
    intent: 'greeting'
  });
  const now = Date.now();
  const profile = MOOD_PROFILES[session.mood] || MOOD_PROFILES.intermedio;
  coupleDb.updateSession(jid, {
    stage: question.stage,
    asked_count: session.asked_count + 1,
    last_question: question.text,
    last_bot_at: now,
    expires_at: now + DEFAULT_DURATION_MS
  });
  return {
    text: sanitizeReply(
      [
        `💞 Sigo aquí, ${profile.emoji}`,
        profile.greeting[0],
        '',
        question.text,
        '',
        `_Botsito · ${profile.label} ${profile.emoji}_`
      ].join('\n\n')
    ),
    question,
    session: coupleDb.getActiveSession(jid)
  };
}

function stopChat(chatJid) {
  const jid = String(chatJid || '').trim();
  const session = coupleDb.getActiveSession(jid);
  if (!session) return null;
  const profile = MOOD_PROFILES[session.mood] || MOOD_PROFILES.intermedio;
  coupleDb.stopSession(jid);
  resetRuntime(jid);
  return sanitizeReply(
    [profile.goodbye, '', `_Botsito · ${profile.label} ${profile.emoji}_`].join('\n')
  );
}

function secretMenu(prefix = '#') {
  return sanitizeReply(
    [
      '💞 *BOTSITO*',
      '_Menú privado_',
      '',
      '🧸 *Bot de pareja*',
      `▸ *${prefix}mc* — despierta a Botsito en este chat.`,
      `▸ *${prefix}mc off* — lo manda a dormir.`,
      '',
      `▸ También responde a: *${prefix}botsito*, *${prefix}cmbot*, *${prefix}botcm*, *${prefix}botmc*.`,
      '',
      '_Háblale bonito y se pondrá feliz; si lo tratas mal, se enoja o se pone triste._'
    ].join('\n')
  );
}

function isAddressedToBot({ sock, message, text, session, groupJid = null }) {
  if (!groupJid) return true;
  const value = normalizeText(text);
  if (/(?:^|\s)(botsito|botcito|bot pareja|mc)(?:\s|$)/.test(value)) return true;

  const mentions = getMentions(message.message);
  if (mentions.length && matchesAnyJid(mentions, botJids(sock))) return true;

  const quoted = getQuoted(message.message);
  if (quoted && quoted.participant && matchesAnyJid([quoted.participant], botJids(sock))) {
    return true;
  }

  if (session.last_question) {
    const quotedText = normalizeText(getQuotedText(message.message));
    const lastQuestion = normalizeText(session.last_question);
    if (
      quotedText &&
      lastQuestion &&
      (quotedText.includes(lastQuestion.slice(0, 40)) || lastQuestion.includes(quotedText.slice(0, 40)))
    ) {
      return true;
    }
  }
  return false;
}

async function sendReply(sock, chatJid, message, text, delay = true) {
  try {
    await sock.sendPresenceUpdate('composing', chatJid);
  } catch {
    // La presencia es opcional.
  }
  if (delay) await sleep(randomInt(450, 1100));
  await sock.sendMessage(chatJid, { text: sanitizeReply(text) }, { quoted: message });
}

async function handlePassive({
  sock,
  message,
  text,
  chatJid,
  groupJid = null,
  senderJids = [],
  isCommand = false,
  delay = true
} = {}) {
  if (isCommand) return null;
  const value = String(text || '').trim();
  if (!value || /^https?:\/\//i.test(value)) return null;

  const session = coupleDb.getActiveSession(chatJid);
  if (!session) return null;

  const now = Date.now();
  const state = stateFor(chatJid);
  const addressed = isAddressedToBot({ sock, message, text: value, session, groupJid });

  if (state.mutedUntil > now) {
    if (!addressed) return null;
    state.mutedUntil = 0;
  }

  const gap = now - (session.last_bot_at || 0);
  const minGap = groupJid ? 18000 : 6000;
  if (!addressed && gap < minGap) return null;
  if (addressed && gap < 2000) return null;
  if (groupJid && !addressed && !looksLikeAnswer(value)) return null;

  state.replies = state.replies.filter((timestamp) => now - timestamp < 10 * 60 * 1000);
  const maxReplies = groupJid ? 10 : 30;
  if (state.replies.length >= maxReplies) return null;

  const intent = classifyIntent(value);
  if (intent.intent === 'stop') {
    state.mutedUntil = now + MUTE_AFTER_STOP_MS;
    await sendReply(sock, chatJid, message, composeStop(session.mood), delay);
    state.replies.push(now);
    coupleDb.updateSession(chatJid, {
      mood: 'intermedio',
      last_user_at: now,
      last_bot_at: now,
      expires_at: now + DEFAULT_DURATION_MS
    });
    return { handled: true, intent: 'stop', mood: 'intermedio', question: null };
  }

  const previousMood = session.mood;
  const mood = detectMood(value, previousMood, {
    gapMs: session.last_user_at ? now - session.last_user_at : 0,
    state,
    intent
  });

  const question = shouldAsk(intent.intent)
    ? selectQuestion({
        mood,
        askedCount: session.asked_count,
        lastQuestion: session.last_question,
        intent: intent.intent,
        group: intent.group || null,
        questionNumber: intent.questionNumber || null
      })
    : null;

  const reply = composeReply({
    mood,
    previousMood,
    intent,
    question,
    seed: now + session.asked_count + value.length
  });
  await sendReply(sock, chatJid, message, reply, delay);
  state.replies.push(now);
  state.lastMood = mood;

  const askedCount = session.asked_count + (question ? 1 : 0);
  coupleDb.updateSession(chatJid, {
    mood,
    stage: question ? question.stage : session.stage,
    asked_count: askedCount,
    last_question: question ? question.text : session.last_question,
    last_user_at: now,
    last_bot_at: now,
    expires_at: now + DEFAULT_DURATION_MS
  });

  return {
    handled: true,
    mood,
    intent: intent.intent,
    question: question ? question.text : null
  };
}

module.exports = {
  MOOD_PROFILES,
  MOODS: coupleDb.MOODS,
  LEXICONS,
  normalizeText,
  classifyIntent,
  detectMood,
  stageFor,
  selectQuestion,
  composeReply,
  composeStop,
  startChat,
  resumeChat,
  stopChat,
  secretMenu,
  handlePassive,
  resetRuntime
};
