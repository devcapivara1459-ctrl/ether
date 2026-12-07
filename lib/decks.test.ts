import assert from 'node:assert/strict';
import test from 'node:test';
import { deckPresets } from './deck-presets';
import { countCards, validateDeck, type Deck } from './decks';

const deck: Deck = { id: 'deck-a', name: 'Ossário', archetype: 'Necromantes', cards: [
  { name: 'Ossos', category: 'Pilha', copies: 8 },
  { name: 'Servo Ossífero', category: 'Nível 1', copies: 3 },
] };

test('soma cópias e permite salvar o mesmo deck após edição', () => {
  assert.equal(countCards(deck.cards), 11);
  assert.equal(validateDeck(deck, [deck]), null);
  assert.equal(validateDeck({ ...deck, cards: [] }, []), null);
});

test('rejeita nomes duplicados, quantidades inválidas e linhas repetidas', () => {
  assert.ok(validateDeck({ ...deck, id: 'deck-b', name: ' ossário ' }, [deck]));
  assert.ok(validateDeck({ ...deck, cards: [{ ...deck.cards[0], copies: 0 }] }, []));
  assert.ok(validateDeck({ ...deck, cards: [...deck.cards, { ...deck.cards[0], name: ' ossos ' }] }, []));
});

test('os modelos reproduzem as quantidades oficiais e podem ser salvos', () => {
  assert.deepEqual(deckPresets.map(preset => countCards(preset.cards)), [36, 36, 36, 36, 36, 36, 36, 34]);
  for (const preset of deckPresets) {
    assert.equal(validateDeck({ ...preset, id: preset.name, archetype: preset.name }, []), null);
  }
});
