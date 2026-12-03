'use strict';

// node:sqlite se añadió en Node 22.5.0, pero estuvo detrás de
// --experimental-sqlite hasta Node 22.13.0 y Node 23.4.0. ULTIMATE-MD usa
// node:sqlite sin banderas, así que esas son las primeras versiones válidas.
const MIN_NODE_VERSION = '22.13.0';

function parseNodeVersion(version = process.versions.node) {
  return String(version)
    .split('.')
    .map((part) => Number.parseInt(part, 10))
    .map((part) => (Number.isFinite(part) ? part : 0));
}

function isSupportedNode(version = process.versions.node) {
  const [major, minor] = parseNodeVersion(version);
  if (major === 22) return minor >= 13;
  if (major === 23) return minor >= 4;
  return major > 23;
}

module.exports = { MIN_NODE_VERSION, parseNodeVersion, isSupportedNode };
