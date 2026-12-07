import { custosServan, fios, pilhasIniciais } from './marionetes';

export type Side = 0 | 1;
type Pool = { available: number; discarded: number };
export type Player = {
  name: string; deck: string; archetype: string; life: number; servan: boolean;
  pools: Record<string, Pool>; cards: number; discard: number;
  notes: { kind: string; text: string }[]; lastControl: number | null;
};
export type Match = {
  players: [Player, Player]; maxLife: number; starter: Side; active: Side;
  turn: number; preparation: boolean; startedAt: number; turnAt: number;
  endedAt: number | null; winner: Side | null; pending: [boolean, boolean]; timed: boolean;
};
export type Entry = { label: string; at: number; state: Match };
export type Timeline = { entries: Entry[]; cursor: number };
export type Action =
  | { type: 'pass'; at: number }
  | { type: 'finish'; winner: Side | null; at: number }
  | { type: 'life' | 'cards' | 'discard'; side: Side; delta: number }
  | { type: 'pool'; side: Side; resource: string; mode: 'add' | 'spend' | 'recover' | 'remove' | 'discard'; amount?: number }
  | { type: 'servan' | 'accept' | 'skip'; side: Side }
  | { type: 'ability'; side: Side; ability: keyof typeof custosServan; target: string }
  | { type: 'note'; side: Side; kind: string; text: string }
  | { type: 'removeNote'; side: Side; index: number };

export const current = (timeline: Timeline) => timeline.entries[timeline.cursor].state;
export const other = (side: Side): Side => side === 0 ? 1 : 0;
export const round = (match: Match) => Math.ceil(match.turn / 2);
export const pool = (player: Player, name: string): Pool => Object.hasOwn(player.pools, name) ? player.pools[name] : { available: 0, discarded: 0 };
const clamp = (number: number, max = Number.MAX_SAFE_INTEGER) => Math.min(max, Math.max(0, Math.trunc(number)));

type PlayerSetup = Pick<Player, 'name' | 'deck' | 'archetype'> & Partial<Pick<Player, 'cards'>>;

export function createMatch(options: {
  players: [PlayerSetup, PlayerSetup];
  life: number; maxLife: number; starter: Side; timed: boolean; at: number;
}): Timeline {
  const maxLife = Math.max(1, clamp(options.maxLife));
  const buildPlayer = (player: typeof options.players[number]): Player => ({
    ...player, life: Math.max(1, clamp(options.life, maxLife)), cards: clamp(player.cards ?? 0), discard: 0,
    servan: false, lastControl: null, pools: Object.fromEntries(pilhasIniciais.map(name => [name, { available: 0, discarded: 0 }])), notes: [],
  });
  const state: Match = {
    players: [buildPlayer(options.players[0]), buildPlayer(options.players[1])],
    maxLife, starter: options.starter, active: options.starter, turn: 0,
    preparation: true, startedAt: options.at, turnAt: options.at, endedAt: null,
    winner: null, pending: [false, false], timed: options.timed,
  };
  return { entries: [{ label: 'Partida criada', at: options.at, state }], cursor: 0 };
}

function apply(previous: Match, action: Action): [Match, string] | undefined {
  if (previous.endedAt !== null) return;
  const state = structuredClone(previous);
  if (action.type === 'finish') {
    state.endedAt = action.at;
    state.winner = action.winner;
    return [state, action.winner === null ? 'Encerrada sem vencedor' : state.players[action.winner].name + ' venceu'];
  }
  if (action.type === 'pass') {
    if (state.pending.some(Boolean)) return;
    state.active = state.preparation ? state.starter : other(state.active);
    state.turn += 1;
    state.preparation = false;
    state.turnAt = action.at;
    state.pending[state.active] = state.players[state.active].servan;
    return [state, 'Turno ' + state.turn + ' · ' + state.players[state.active].name];
  }
  const player = state.players[action.side];
  const record = (label: string): [Match, string] => [state, player.name + ' · ' + label];
  if (action.type === 'life' || action.type === 'cards' || action.type === 'discard') {
    if (!Number.isFinite(action.delta)) return;
    const old = player[action.type];
    const value = clamp(old + action.delta, action.type === 'life' ? state.maxLife : undefined);
    if (old === value) return;
    player[action.type] = value;
    const labels = { life: 'Vida', cards: 'Baralho', discard: 'Descarte' };
    return record(labels[action.type] + ' ' + (value > old ? '+' : '') + (value - old) + ' → ' + value);
  }
  if (action.type === 'pool') {
    const amount = action.amount ?? 1;
    if (!Number.isSafeInteger(amount) || amount < 1) return;
    const p = { ...pool(player, action.resource) };
    if ((action.mode === 'spend' || action.mode === 'remove') && p.available < amount) return;
    if (action.mode === 'recover' && p.discarded < amount) return;
    if (action.mode === 'add' || action.mode === 'recover') p.available += amount;
    if (action.mode === 'spend' || action.mode === 'remove') p.available -= amount;
    if (action.mode === 'spend' || action.mode === 'discard') p.discarded += amount;
    if (action.mode === 'recover') p.discarded -= amount;
    if (!Number.isSafeInteger(p.available) || !Number.isSafeInteger(p.discarded)) return;
    player.pools = { ...player.pools, [action.resource]: p };
    const labels = { add: 'Gerou', spend: 'Consumiu e descartou', remove: 'Removeu', recover: 'Recuperou', discard: 'Registrou no descarte' };
    return record(labels[action.mode] + ' ' + amount + ' · ' + action.resource);
  }
  if (action.type === 'servan') {
    if (player.archetype !== 'Marionetes') return;
    player.servan = !player.servan;
    state.pending[action.side] = player.servan;
    return record(player.servan ? 'Servan entrou em campo' : 'Servan saiu do campo');
  }
  if (action.type === 'accept' || action.type === 'skip') {
    if (!state.pending[action.side]) return;
    state.pending[action.side] = false;
    if (action.type === 'skip') return record('Geração de Fio dispensada');
    const p = pool(player, fios);
    player.pools[fios] = { ...p, available: p.available + 1 };
    return record('Servan gerou 1 Fio');
  }
  if (action.type === 'ability') {
    const target = action.target.trim();
    const p = pool(player, fios);
    const cost = custosServan[action.ability];
    if (!target || !player.servan || p.available < cost) return;
    if (action.ability === 'controle') {
      if (player.lastControl === state.turn) return;
      player.lastControl = state.turn;
    }
    player.pools[fios] = { available: p.available - cost, discarded: p.discarded + cost };
    const kind = action.ability === 'controle' ? 'Controle' : 'Especial';
    player.notes.push({ kind, text: target });
    return record(kind + ' · ' + target + ' · ' + cost + ' Fio(s) descartado(s)');
  }
  if (action.type === 'note') {
    const text = action.text.trim();
    if (!text) return;
    player.notes.push({ kind: action.kind, text });
    return record(action.kind + ' · ' + text);
  }
  if (action.type === 'removeNote') {
    const note = player.notes[action.index];
    if (!note) return;
    player.notes.splice(action.index, 1);
    return record('Removeu registro · ' + note.text);
  }
}

export function dispatch(timeline: Timeline, action: Action, at = Date.now()): Timeline {
  const result = apply(current(timeline), action);
  if (!result) return timeline;
  const [state, label] = result;
  return {
    entries: [...timeline.entries.slice(0, timeline.cursor + 1), { state, label, at }],
    cursor: timeline.cursor + 1,
  };
}

export function travel(timeline: Timeline, direction: -1 | 1): Timeline {
  return { ...timeline, cursor: clamp(timeline.cursor + direction, timeline.entries.length - 1) };
}
