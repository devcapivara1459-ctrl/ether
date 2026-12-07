import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch, current, dispatch, pool, round, travel } from './match';

const fresh = () => createMatch({ players: [
  { name: 'Ana', deck: 'Ruínas', archetype: 'Marionetes' },
  { name: 'Bruno', deck: '', archetype: 'Necromantes' },
], life: 20, maxLife: 40, starter: 0, timed: true, at: 1 });

test('aplica limites de vida e de contadores físicos', () => {
  const start = fresh();
  const high = dispatch(start, { type: 'life', side: 0, delta: 50 });
  assert.equal(current(high).players[0].life, 40);
  const low = dispatch(high, { type: 'life', side: 0, delta: -80 });
  assert.equal(current(low).players[0].life, 0);
  assert.equal(dispatch(low, { type: 'cards', side: 0, delta: -1 }), low);
  assert.equal(dispatch(low, { type: 'life', side: 0, delta: NaN }), low);
});

test('movimenta e recupera uma Pilha cadastrada sem saldos negativos', () => {
  const action = { type: 'pool', side: 1, resource: 'Cristais' } as const;
  const start = fresh();
  assert.equal(dispatch(start, { ...action, mode: 'spend' }), start);
  const added = dispatch(start, { ...action, mode: 'add', amount: 2 });
  const spent = dispatch(added, { ...action, mode: 'spend' });
  assert.deepEqual(pool(current(spent).players[1], 'Cristais'), { available: 1, discarded: 1 });
  const restored = dispatch(spent, { ...action, mode: 'recover' });
  assert.deepEqual(pool(current(restored).players[1], 'Cristais'), { available: 2, discarded: 0 });
  assert.deepEqual(current(travel(restored, -1)), current(spent));
  assert.deepEqual(travel(travel(restored, -1), 1), restored);
  const branched = dispatch(travel(restored, -1), { ...action, mode: 'remove' });
  assert.deepEqual(pool(current(branched).players[1], 'Cristais'), { available: 0, discarded: 1 });
  assert.equal(travel(branched, 1).cursor, branched.cursor);
});

test('Servan pede confirmação na entrada e no início do próprio turno', () => {
  const placed = dispatch(fresh(), { type: 'servan', side: 0 });
  assert.equal(current(placed).preparation, true);
  assert.deepEqual(current(placed).pending, [true, false]);
  assert.equal(dispatch(placed, { type: 'pass', at: 2 }), placed);
  const accepted = dispatch(placed, { type: 'accept', side: 0 });
  assert.equal(pool(current(accepted).players[0], 'Fios').available, 1);
  assert.equal(dispatch(accepted, { type: 'accept', side: 0 }), accepted);
  const turn1 = dispatch(accepted, { type: 'pass', at: 3 });
  assert.equal(current(turn1).turn, 1);
  assert.deepEqual(current(turn1).pending, [true, false]);
  const skip = dispatch(turn1, { type: 'skip', side: 0 });
  const turn2 = dispatch(skip, { type: 'pass', at: 4 });
  assert.deepEqual(current(turn2).pending, [false, false]);
  assert.equal(current(turn2).active, 1);
  const turn3 = dispatch(turn2, { type: 'pass', at: 5 });
  assert.equal(round(current(turn3)), 2);
  assert.equal(current(turn3).pending[0], true);
  const removed = dispatch(turn3, { type: 'servan', side: 0 });
  assert.equal(current(removed).pending[0], false);
});

test('Especial e Controle descartam Fios e Controle tem limite por turno', () => {
  const abilities = { type: 'ability', side: 0, target: 'Marionete → rival' } as const;
  const added = dispatch(fresh(), { type: 'pool', side: 0, resource: 'Fios', mode: 'add', amount: 7 });
  assert.equal(dispatch(added, { ...abilities, ability: 'especial' }), added);
  const placed = dispatch(added, { type: 'servan', side: 0 });
  const special = dispatch(placed, { ...abilities, ability: 'especial' });
  const controlled = dispatch(special, { ...abilities, ability: 'controle' });
  assert.deepEqual(pool(current(controlled).players[0], 'Fios'), { available: 3, discarded: 4 });
  assert.equal(dispatch(controlled, { ...abilities, ability: 'controle' }), controlled);
  assert.equal(current(controlled).players[0].notes.length, 2);
  assert.equal(current(travel(controlled, -1)).players[0].notes.length, 1);
});

test('encerra a partida com vencedor e bloqueia alterações até desfazer', () => {
  const ended = dispatch(fresh(), { type: 'finish', winner: 1, at: 5 });
  assert.equal(current(ended).winner, 1);
  assert.equal(dispatch(ended, { type: 'life', side: 1, delta: -5 }), ended);
  assert.equal(current(travel(ended, -1)).endedAt, null);
});
