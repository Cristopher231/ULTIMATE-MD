'use strict';

const fs = require('fs');
const path = require('path');

// Baileys 7 es un paquete ESM. El resto del bot es CommonJS, así que se carga
// una sola vez con import() dinámico y se reutiliza la misma promesa.
let modulePromise = null;

function loadBaileys() {
  if (!modulePromise) {
    modulePromise = import('@whiskeysockets/baileys').catch((error) => {
      modulePromise = null;
      throw new Error(
        `No se pudo cargar @whiskeysockets/baileys 7: ${error.message}. ` +
          'Verifica que Node.js sea 20 o superior y que npm install haya terminado.'
      );
    });
  }
  return modulePromise;
}

// Lee la versión real instalada sin importar el paquete ESM. Se usa en #botinfo
// y #estado para no mostrar una versión fija que quede desactualizada.
function installedVersion() {
  const candidates = [];
  try {
    candidates.push(require.resolve('@whiskeysockets/baileys/package.json'));
  } catch {
    // El paquete puede no exponer package.json en su mapa de exports.
  }
  candidates.push(path.join(__dirname, '..', '..', 'node_modules', '@whiskeysockets', 'baileys', 'package.json'));

  for (const file of candidates) {
    try {
      const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (pkg && pkg.version) return String(pkg.version);
    } catch {
      // Se prueba la siguiente ruta.
    }
  }
  return '';
}

module.exports = { loadBaileys, installedVersion };
