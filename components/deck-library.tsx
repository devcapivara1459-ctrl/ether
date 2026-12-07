'use client';

import { useState } from 'react';
import { Layers3, Plus, Trash2 } from 'lucide-react';
import { deckPresets, presetSource } from '../lib/deck-presets';
import { CardArtFields, CardArtPreview } from './card-art';
import { Button } from './ui/button';
import { categories, countCards, validateDeck, type Deck, type DeckCard } from '../lib/decks';

type Row = DeckCard & { rowId: string };
const newRow = (): Row => ({ rowId: crypto.randomUUID(), name: '', category: 'Nível 1', copies: 1 });

function DeckEditor({ decks, deck, onSave, onCancel }: { decks: Deck[]; deck: Deck; onSave: (deck: Deck) => void; onCancel: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => deck.cards.map(card => ({ ...card, rowId: crypto.randomUUID() })));
  const [reading, setReading] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const update = (id: string, patch: Partial<DeckCard>) => setRows(previous =>
    previous.map(row => row.rowId === id ? { ...row, ...patch } : row));

  return <form className="surface deck-editor" onSubmit={event => {
    event.preventDefault();
    if (reading.length) return;
    const form = new FormData(event.currentTarget);
    const candidate = {
      id: deck.id,
      name: String(form.get('name')).trim(),
      archetype: String(form.get('archetype')).trim(),
      cards: rows.map(({ name, category, copies, art }) => ({ name: name.trim(), category, copies, art: art?.trim() || undefined })),
    };
    const problem = validateDeck(candidate, decks);
    setError(problem);
    if (!problem) onSave(candidate);
  }}>
    <h2>{deck.name ? 'Editar deck' : 'Novo deck'}</h2>
    <div className="deck-fields">
      <label>Nome do deck<input name="name" defaultValue={deck.name} required maxLength={80} placeholder="Ex. Ossos da Penumbra" /></label>
      <label>Arquétipo<input name="archetype" defaultValue={deck.archetype} maxLength={60} placeholder="Opcional" /></label>
    </div>
    <div className="deck-heading"><h3>Cartas</h3><output>{countCards(rows)} cartas</output></div>
    {rows.map((row, index) => <div className="deck-row" key={row.rowId}>
      <label>Nome da carta<input required value={row.name} maxLength={120} onChange={event => update(row.rowId, { name: event.target.value })} /></label>
      <label>Categoria<select value={row.category} onChange={event => update(row.rowId, { category: event.target.value as DeckCard['category'] })}>
        {categories.map(category => <option key={category}>{category}</option>)}
      </select></label>
      <label>Cópias<input required type="number" min={1} max={999} value={row.copies || ''} onChange={event => update(row.rowId, { copies: Number(event.target.value) })} /></label>
      <Button variant="danger" aria-label={'Remover carta ' + (index + 1)} onClick={() => setRows(previous => previous.filter(item => item.rowId !== row.rowId))}><Trash2 size={17} /></Button>
      <CardArtFields art={row.art ?? ''} onChange={art => update(row.rowId, { art })}
        onBusy={busy => setReading(previous => busy ? [...previous, row.rowId] : previous.filter(id => id !== row.rowId))} />
    </div>)}
    <Button onClick={() => setRows(previous => [...previous, newRow()])}><Plus size={17} /> Adicionar carta</Button>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="pool-actions">
      <Button type="submit" variant="primary" disabled={reading.length > 0}>Salvar deck</Button>
      <Button onClick={onCancel}>Cancelar</Button>
    </div>
  </form>;
}

export function DeckLibrary({ decks, save }: { decks: Deck[]; save: (decks: Deck[]) => boolean }) {
  const [presetName, setPresetName] = useState('');
  const preset = deckPresets.find(item => item.name === presetName);
  const [editing, setEditing] = useState<Deck | null>(null);
  if (editing) return <DeckEditor key={editing.id} decks={decks} deck={editing} onCancel={() => setEditing(null)} onSave={deck => {
    if (save(decks.some(item => item.id === deck.id) ? decks.map(item => item.id === deck.id ? deck : item) : [...decks, deck])) setEditing(null);
  }} />;

  return <section className="deck-library" aria-label="Decks cadastrados">
    <div className="deck-heading"><p>{decks.length === 0 ? 'Nenhum deck cadastrado neste dispositivo.' : decks.length + (decks.length === 1 ? ' deck cadastrado' : ' decks cadastrados')}</p>
      <Button variant="primary" onClick={() => setEditing({ id: crypto.randomUUID(), name: '', archetype: '', cards: [] })}><Plus size={17} /> Cadastrar deck</Button></div>
    <section className="surface deck-presets" aria-labelledby="presets-heading">
      <h2 id="presets-heading">Decks pré-construídos</h2>
      <div className="deck-preset-controls">
        <label>Modelo de Eras Místicas<select value={presetName} onChange={event => setPresetName(event.target.value)}>
          <option value="">Selecione um modelo</option>
          {deckPresets.map(model => <option key={model.name} value={model.name}>{model.name} · {countCards(model.cards)} cartas</option>)}
        </select></label>
        <Button disabled={!preset} onClick={() => {
          if (!preset) return;
          setEditing({ id: crypto.randomUUID(), name: preset.name, archetype: preset.name, cards: preset.cards });
        }}>Criar a partir do modelo</Button>
      </div>
      <a href={presetSource} target="_blank" rel="noreferrer">Consultar listas no site oficial</a>
    </section>
    {decks.map(deck => <article className="surface deck-card" key={deck.id}>
      <div className="deck-heading">
        <div><h2>{deck.name}</h2><p>{deck.archetype && deck.archetype + ' · '}{countCards(deck.cards)} cartas</p></div>
        <div className="pool-actions">
          <Button onClick={() => setEditing(deck)}>Editar</Button>
          <Button variant="danger" onClick={() => {
            if (window.confirm('Excluir o deck “' + deck.name + '”?')) save(decks.filter(item => item.id !== deck.id));
          }}>Excluir</Button>
        </div>
      </div>
      {deck.cards.length > 0 && <details><summary><Layers3 size={17} /> Lista de cartas</summary>
        <ul className="action-log">{deck.cards.map(card => <li key={card.category + '|' + card.name}><div className="deck-card-entry">{card.art && <CardArtPreview art={card.art} name={card.name} />}{card.name} · {card.category}</div><strong>×{card.copies}</strong></li>)}</ul>
      </details>}
    </article>)}
  </section>;
}
