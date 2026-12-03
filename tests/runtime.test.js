'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MIN_NODE_VERSION, parseNodeVersion, isSupportedNode } = require('../src/utils/runtime');

test('la versión mínima de Node es la primera con node:sqlite sin banderas', () => {
  assert.equal(MIN_NODE_VERSION, '22.13.0');
  assert.deepEqual(parseNodeVersion('22.13.0'), [22, 13, 0]);

  assert.equal(isSupportedNode('20.19.0'), false);
  assert.equal(isSupportedNode('22.5.0'), false);
  assert.equal(isSupportedNode('22.12.0'), false);
  assert.equal(isSupportedNode('22.13.0'), true);
  assert.equal(isSupportedNode('22.22.1'), true);
  assert.equal(isSupportedNode('23.3.0'), false);
  assert.equal(isSupportedNode('23.4.0'), true);
  assert.equal(isSupportedNode('24.0.0'), true);
  assert.equal(isSupportedNode('26.13.1'), true);
});
