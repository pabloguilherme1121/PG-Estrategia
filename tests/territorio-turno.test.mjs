import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../catalog.mjs';
import { initMission, legalMoves, play, undo } from '../core.mjs';

function iniciarMissao() {
  const mission = MISSIONS.find((m) => m.family === 'territorio');
  assert.ok(mission, 'Deve existir uma missão de território');
  return initMission(mission.id);
}

function estadoDoJogo(state) {
  const { notice, history, ...restante } = state;
  return restante;
}

test('jogada legal da interface avança o turno e desfazer recupera o estado', () => {
  const inicial = iniciarMissao();
  const antes = structuredClone(estadoDoJogo(inicial));
  const cell = legalMoves(inicial)[0];
  assert.equal(typeof cell, 'number', 'Deve existir uma jogada legal');

  const jogado = play(inicial, { cell: Number(cell) });
  assert.equal(jogado.turn, inicial.turn + 1);

  const desfeito = undo(jogado);
  assert.deepEqual(estadoDoJogo(desfeito), antes);
});

test('número puro não avança o turno', () => {
  const inicial = iniciarMissao();
  const cell = legalMoves(inicial)[0];
  assert.equal(typeof cell, 'number', 'Deve existir uma jogada legal');

  const resultado = play(inicial, cell);
  assert.equal(resultado.turn, inicial.turn);
});

test('jogada em célula ocupada não avança o turno', () => {
  const inicial = iniciarMissao();
  const cell = legalMoves(inicial)[0];
  assert.equal(typeof cell, 'number', 'Deve existir uma jogada legal');

  const jogado = play(inicial, { cell });
  assert.equal(jogado.turn, inicial.turn + 1);
  assert.ok(!legalMoves(jogado).includes(cell), 'A célula jogada deve estar ocupada');

  const resultado = play(jogado, { cell });
  assert.equal(resultado.turn, jogado.turn);
});
