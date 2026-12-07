export const categories = ['Nível 1', 'Nível 2', 'Nível 3', 'Nível E', 'Terreno', 'Ativação', 'Especial', 'Armadilha', 'Pilha', 'Outras'] as const;
export type Category = typeof categories[number];
export type DeckCard = { name: string; category: Category; copies: number; art?: string };
export type Deck = { id: string; name: string; archetype: string; cards: DeckCard[] };

export const countCards = (cards: DeckCard[]) => cards.reduce((total, card) => total + card.copies, 0);
const normalized = (text: string) => text.trim().toLocaleLowerCase('pt-BR');

export function validCardArt(art: string): boolean {
  if (art.startsWith('data:')) {
    return art.length <= 246000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(art);
  }
  if (!art.startsWith('https://') || art.length > 2048) return false;
  try {
    const url = new URL(art);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateDeck(deck: Deck, decks: Deck[]): string | null {
  if (!deck.name.trim()) return 'Informe o nome do deck.';
  if (decks.some(item => item.id !== deck.id && normalized(item.name) === normalized(deck.name))) {
    return 'Já existe um deck com esse nome.';
  }
  const names = new Set<string>();
  for (const card of deck.cards) {
    if (!card.name.trim()) return 'Informe o nome de cada carta ou remova a linha vazia.';
    if (!Number.isSafeInteger(card.copies) || card.copies < 1 || card.copies > 999) {
      return 'Use uma quantidade inteira de 1 a 999 para cada carta.';
    }
    if (card.art && !validCardArt(card.art)) return 'Use um arquivo aceito ou uma URL HTTPS válida para a arte.';
    const key = normalized(card.name) + '|' + card.category;
    if (names.has(key)) return 'Some as cópias de cartas repetidas com a mesma categoria em uma única linha.';
    names.add(key);
  }
  return null;
}
