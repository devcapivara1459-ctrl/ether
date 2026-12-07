'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Activity, BookOpen, ChevronRight, CircleHelp, Clock3, Download, Flame, Heart, History, Layers3, LibraryBig, Minus, Plus, Redo2, ScrollText, Settings2, Shield, Sparkles, Swords, Undo2, Users, WifiOff } from 'lucide-react';
import { DeckLibrary } from '../components/deck-library';
import { countCards, type Deck } from '../lib/decks';
import { Button } from '../components/ui/button';
import { createMatch, current, dispatch, pool, round, travel, type Action, type Match, type Side, type Timeline } from '../lib/match';
import { arquétipos, custosServan, fios, pilhasIniciais } from '../lib/marionetes';

type View = 'home' | 'setup' | 'table' | 'history' | 'settings' | 'decks';
type Saved = { active: Timeline | null; past: Timeline[]; resources: string[]; flipped: boolean; decks: Deck[] };
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const key = 'ether-companion-v1';
const blank: Saved = { active: null, past: [], resources: pilhasIniciais, flipped: true, decks: [] };
const subscribe = () => () => {};
let storedRaw: string | null | undefined;
let storedSnapshot = blank;

function readSaved(): Saved {
  try {
    const raw = localStorage.getItem(key);
    if (raw === storedRaw) return storedSnapshot;
    const parsed = raw ? JSON.parse(raw) : blank;
    storedRaw = raw;
    storedSnapshot = parsed && Array.isArray(parsed.past) && Array.isArray(parsed.resources) ? { ...blank, ...parsed, decks: Array.isArray(parsed.decks) ? parsed.decks : [] } : blank;
    return storedSnapshot;
  } catch { return blank; }
}

const duration = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

function Setup({ start, hasActive, decks }: { start: (match: Timeline) => void; hasActive: boolean; decks: Deck[] }) {
  const archetypeOptions = Array.from(decks.reduce((options, deck) => {
    const key = deck.archetype.toLocaleLowerCase('pt-BR');
    if (key && !options.has(key)) options.set(key, deck.archetype);
    return options;
  }, new Map<string, string>(arquétipos.map(item => [item.toLocaleLowerCase('pt-BR'), item]))).values());
  const [deckIds, setDeckIds] = useState<[string, string]>(["", ""]);
  return <form className="surface setup" onSubmit={event => {
    event.preventDefault();
    if (hasActive && !window.confirm('Substituir a partida em andamento?')) return;
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const player = (index: Side) => {
      const deck = decks.find(item => item.id === value('savedDeck' + index));
      return {
        name: value('name' + index) || 'Jogador ' + (index + 1),
        deck: deck?.name ?? value('deck' + index),
        archetype: value('archetype' + index),
        cards: deck ? countCards(deck.cards) : 0,
      };
    };
    start(createMatch({
      players: [player(0), player(1)], life: Number(value('life')), maxLife: Number(value('max')),
      starter: value('starter') === '1' ? 1 : 0, timed: data.has('timed'), at: Date.now(),
    }));
  }}>
    <div className="setup-grid">{([0, 1] as const).map(side => <fieldset key={side}>
      <legend>Jogador {side + 1}</legend>
      <label>Nome<input name={'name' + side} defaultValue={'Jogador ' + (side + 1)} maxLength={40} required /></label>
      <label>Arquétipo<select name={'archetype' + side} defaultValue={arquétipos[side]}>{archetypeOptions.map(item => <option key={item}>{item}</option>)}<option>Sem arquétipo</option></select></label>
      {decks.length > 0 && <label>Deck cadastrado<select name={'savedDeck' + side} value={deckIds[side]} onChange={event => {
        const id = event.target.value;
        setDeckIds(previous => side === 0 ? [id, previous[1]] : [previous[0], id]);
        const selected = decks.find(item => item.id === id);
        const archetype = archetypeOptions.find(item => item.toLocaleLowerCase('pt-BR') === selected?.archetype.toLocaleLowerCase('pt-BR'));
        const field = event.target.form?.elements.namedItem('archetype' + side);
        if (archetype && field instanceof HTMLSelectElement) field.value = archetype;
      }}>
        <option value="">Informar manualmente</option>
        {decks.map(deck => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
      </select></label>}
      {!deckIds[side] && <label>Deck<input name={'deck' + side} placeholder="Nome do deck (opcional)" maxLength={80} /></label>}
    </fieldset>)}</div>
    <fieldset><legend>Regras da mesa</legend><div className="setup-grid rules">
      <label>Vida inicial<input name="life" type="number" min={1} max={999} defaultValue={20} required onChange={event => {
        const form = event.currentTarget.form;
        if (form) (form.elements.namedItem('max') as HTMLInputElement).min = event.currentTarget.value || '1';
      }} /></label>
      <label>Vida máxima<input name="max" type="number" min={20} max={999} defaultValue={40} required /></label>
      <label>Quem começa<select name="starter"><option value="0">Jogador 1</option><option value="1">Jogador 2</option></select></label>
      <label>Modo de partida<select name="mode"><option value="table">Modo Mesa</option></select></label>
    </div><label className="check"><input name="timed" type="checkbox" /> Exibir cronômetro de turno</label></fieldset>
    <Button variant="primary" type="submit"><Swords size={19} /> Iniciar partida</Button>
  </form>;
}

function Seat({ game, side, flip, resources, send }: { game: Match; side: Side; flip: boolean; resources: string[]; send: (action: Action) => void }) {
  const player = game.players[side];
  const isPuppet = player.archetype === 'Marionetes';
  const isNecromancer = player.archetype === 'Necromantes';
  const ended = game.endedAt !== null;
  const threads = pool(player, fios).available;
  return <section className={'seat ' + (side === 1 ? 'seat-opponent ' : '') + (flip ? 'rotated' : '')} aria-label={player.name}>
    <div className="seat-inner">
      <div className="seat-heading"><div><h2>{player.name}</h2><p>{player.archetype}{player.deck && ' · ' + player.deck}</p></div>
        {game.active === side && !game.preparation && !ended && <span className="tag">Turno ativo</span>}
      </div>
      <div className="life"><span className="label"><Heart size={16} /> Pontos de vida</span>
        <div className="life-controls">{[-5, -1, 0, 1, 5].map(delta => delta === 0 ? <output key={delta} aria-label={'Vida de ' + player.name}>{player.life}</output> :
          <Button key={delta} aria-label={(delta > 0 ? 'Adicionar ' : 'Remover ') + Math.abs(delta) + ' pontos de vida de ' + player.name} disabled={ended || (delta < 0 ? player.life === 0 : player.life === game.maxLife)} onClick={() => send({ type: 'life', side, delta })}>{delta > 0 ? '+' : '−'}{Math.abs(delta)}</Button>)}</div>
        <small>Limite de {game.maxLife} PV</small>
      </div>
      <details open><summary><Layers3 size={17} /> Pilhas <ChevronRight size={16} /></summary>
        <div className="pools">{resources.map(resource => {
          const values = pool(player, resource);
          return <article className="pool" key={resource}><strong>{resource}</strong>
            <div className="pool-values"><span><b>{values.available}</b> em campo</span><span><b>{values.discarded}</b> no descarte</span></div>
            <div className="pool-actions">
              <Button disabled={ended} onClick={() => send({ type: 'pool', side, resource, mode: 'add' })} aria-label={'Adicionar ' + resource}><Plus size={16} /> Gerar</Button>
              <Button disabled={ended || !values.available} onClick={() => send({ type: 'pool', side, resource, mode: 'spend' })}>Consumir</Button>
              <Button disabled={ended || !values.discarded} onClick={() => send({ type: 'pool', side, resource, mode: 'recover' })}>Recuperar</Button>
            </div>
            <details className="correction"><summary>Corrigir pilha</summary><div className="pool-actions">
              <Button disabled={ended || !values.available} onClick={() => send({ type: 'pool', side, resource, mode: 'remove' })}>Retirar do campo</Button>
              <Button disabled={ended} onClick={() => send({ type: 'pool', side, resource, mode: 'discard' })}>Somar ao descarte</Button>
            </div></details>
          </article>;
        })}</div>
      </details>
      <details open={game.pending[side] || undefined}><summary><Sparkles size={17} /> {isPuppet ? 'Servan e Marionetes' : isNecromancer ? 'Necromantes' : 'Efeitos e criaturas'} <ChevronRight size={16} /></summary>
        {isPuppet && <div className="ability">
          <label className="check"><input type="checkbox" checked={player.servan} disabled={ended} onChange={() => send({ type: 'servan', side })} /> Servan, o Maestro em campo</label>
          {game.pending[side] && !ended && <div className="notice" role="status"><strong>Servan pode gerar 1 Fio</strong><div className="pool-actions">
            <Button variant="primary" onClick={() => send({ type: 'accept', side })}>Confirmar geração</Button><Button onClick={() => send({ type: 'skip', side })}>Ignorar</Button>
          </div></div>}
          <form onSubmit={event => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter ?? undefined);
            const ability = data.get('ability') === 'controle' ? 'controle' : 'especial';
            const target = String(data.get('target') ?? '').trim();
            if (target && window.confirm('Confirmar ' + ability + ' e descartar ' + custosServan[ability] + ' Fio(s)?')) {
              send({ type: 'ability', side, ability, target });
              form.reset();
            }
          }}>
            <label>Marionete e criatura alvo<input name="target" placeholder="Ex. Marionete → criatura" required maxLength={120} disabled={ended} /></label>
            <div className="pool-actions">
              <Button type="submit" name="ability" value="especial" disabled={ended || !player.servan || threads < custosServan.especial}>Especial · 1 Fio</Button>
              <Button type="submit" name="ability" value="controle" disabled={ended || !player.servan || threads < custosServan.controle || player.lastControl === game.turn}>Assumir controle · 3 Fios</Button>
            </div>
          </form>
        </div>}
        <form className="notes" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const text = String(data.get('note') ?? '').trim();
          if (text) send({ type: 'note', side, kind: String(data.get('kind')), text });
          event.currentTarget.reset();
        }}>
          <label>Tipo de registro<select name="kind" disabled={ended}>{(isPuppet ? ['Conexão', 'Controle', 'Marionete Executora', 'Conselheiro do Rei', 'Boneco de Seda', 'Boneco de Umbra', 'Lucy, Obra-Prima', 'Efeito'] : isNecromancer ? ['Ressurreição', 'Criatura', 'Habilidade', 'Efeito'] : ['Criatura', 'Habilidade', 'Efeito']).map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Descrição<input name="note" required maxLength={160} disabled={ended} placeholder="Criatura, condição ou duração" /></label>
          <Button type="submit" disabled={ended}>Registrar</Button>
        </form>
        {player.notes.length > 0 && <ul className="note-list">{player.notes.map((note, index) => <li key={index}>{note.kind} · {note.text}<Button variant="ghost" disabled={ended} onClick={() => send({ type: 'removeNote', side, index })}>Remover</Button></li>)}</ul>}
      </details>
      <details><summary><LibraryBig size={17} /> Cartas físicas <ChevronRight size={16} /></summary>
        <div className="cards-count">{(['cards', 'discard'] as const).map(type => {
          const label = type === 'cards' ? 'Baralho' : 'Descarte';
          return <div key={type}><span>{label}</span><Button disabled={ended || !player[type]} aria-label={'Reduzir ' + label} onClick={() => send({ type, side, delta: -1 })}><Minus size={16} /></Button>
          <output aria-label={label}>{player[type]}</output><Button disabled={ended} aria-label={'Aumentar ' + label} onClick={() => send({ type, side, delta: 1 })}><Plus size={16} /></Button></div>;
        })}</div>
      </details>
    </div>
  </section>;
}

function Actions({ timeline }: { timeline: Timeline }) {
  return <ol className="action-log">{timeline.entries.slice(0, timeline.cursor + 1).reverse().map((entry, index) =>
    <li key={index}><span>{entry.label}</span><time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></li>
  )}</ol>;
}

function Table({ timeline, resources, flipped, send, step, archive }: {
  timeline: Timeline; resources: string[]; flipped: boolean; send: (action: Action) => void; step: (direction: -1 | 1) => void; archive: () => void;
}) {
  const game = current(timeline);
  const [now, setNow] = useState(game.turnAt);
  const [finishing, setFinishing] = useState(false);
  const ended = game.endedAt !== null;
  useEffect(() => {
    if (!game.timed || ended) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [game.timed, ended]);

  return <div className="table">
    <Seat game={game} side={1} flip={flipped} resources={resources} send={send} />
    <section className="turnbar" aria-label="Controle de turnos">
      <div><span className="label">{game.preparation ? 'Preparação' : 'Rodada ' + round(game)}</span>
        <strong>{game.preparation ? 'Turno 0' : 'Turno ' + game.turn + ' · ' + game.players[game.active].name}</strong>
        {game.timed && <span className="time"><Clock3 size={15} /> {duration((game.endedAt ?? now) - game.turnAt)}</span>}
      </div>
      <div className="turn-actions"><Button aria-label="Desfazer" disabled={!timeline.cursor} onClick={() => step(-1)}><Undo2 size={19} /></Button>
        <Button aria-label="Refazer" disabled={timeline.cursor === timeline.entries.length - 1} onClick={() => step(1)}><Redo2 size={19} /></Button>
        {!ended && <Button variant="primary" disabled={game.pending.some(Boolean)} onClick={() => send({ type: 'pass', at: Date.now() })}>{game.preparation ? 'Iniciar turnos' : 'Passar turno'}</Button>}
      </div>
      {!ended && game.pending.some(Boolean) && <small className="turn-hint">Confirme ou dispense a geração de Fio para avançar.</small>}
    </section>
    <Seat game={game} side={0} flip={false} resources={resources} send={send} />
    <section className="surface table-end">
      {ended ? <div className="closing"><strong>{game.winner === null ? 'Partida encerrada sem vencedor' : 'Vencedor: ' + game.players[game.winner].name}</strong><Button variant="primary" onClick={archive}>Salvar no histórico</Button></div>
        : finishing ? <form className="closing" onSubmit={event => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('winner');
          send({ type: 'finish', winner: value === '0' ? 0 : value === '1' ? 1 : null, at: Date.now() });
          setFinishing(false);
        }}><label>Vencedor<select name="winner" defaultValue={game.players[1].life === 0 && game.players[0].life > 0 ? '0' : game.players[0].life === 0 && game.players[1].life > 0 ? '1' : 'none'}><option value="none">Sem vencedor</option>{game.players.map((player, index) => <option value={index} key={index}>{player.name}</option>)}</select></label>
          <Button variant="danger" type="submit">Confirmar encerramento</Button><Button onClick={() => setFinishing(false)}>Cancelar</Button>
        </form> : <Button variant="danger" onClick={() => setFinishing(true)}>Encerrar partida</Button>}
      <details><summary><History size={17} /> Histórico de ações <ChevronRight size={16} /></summary><Actions timeline={timeline} /></details>
    </section>
  </div>;
}

const deferred = [
  { title: 'Catálogo de cartas', icon: Layers3, description: 'Busca e cadastro de cartas', phase: 'Fase 2' },
  { title: 'Estatísticas', icon: Activity, description: 'Desempenho em partidas', phase: 'Fase 3' },
];

export default function Home() {
  const initial = useSyncExternalStore(subscribe, readSaved, () => blank);
  const [edited, setEdited] = useState<Saved | null>(null);
  const saved = edited ?? initial;
  const [view, setView] = useState<View>('home');
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [offline, setOffline] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const go = (next: View) => { setView(next); window.scrollTo(0, 0); };
  const commit = (next: Saved, requireStorage = false) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setEdited(next);
      setError('');
      return true;
    } catch {
      if (!requireStorage) setEdited(next);
      setError('Não foi possível salvar neste dispositivo. Libere espaço ou reduza as imagens do deck.');
      return false;
    }
  };

  useEffect(() => {
    const onInstall = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const onNetwork = () => setOffline(!navigator.onLine);
    window.addEventListener('beforeinstallprompt', onInstall);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    const updateNetwork = window.setTimeout(onNetwork, 0);
    let mounted = true;
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register((process.env.NEXT_PUBLIC_BASE_PATH || '') + '/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => { if (mounted) setReady(true); })
        .catch(() => { if (mounted) setReady(false); });
    }
    return () => {
      mounted = false;
      window.clearTimeout(updateNetwork);
      window.removeEventListener('beforeinstallprompt', onInstall);
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
    };
  }, []);

  const summary = saved.active ? current(saved.active) : null;
  const titles = { setup: 'Nova partida', table: 'Mesa de duelo', history: 'Histórico de partidas', settings: 'Configurações', decks: 'Meus decks' };
  return <div className="app-shell">
    <header className="header"><div className="header-inner">
      <button className="brand" onClick={() => go('home')} aria-label="Éther Companion, início"><span className="brand-icon"><Swords size={23} /></span><span>Éther <b>Companion</b></span></button>
      <div className="device"><span className="status-dot" />{offline ? 'Offline' : 'Modo local'}</div>
    </div></header>
    <main id="main" className={view === 'table' ? 'wide' : ''}>
      {error && <p role="alert" className="notice">{error}</p>}
      {view === 'home' ? <>
        <section className="hero">
          <div className="hero-mark" aria-hidden="true"><div className="sigil"><Swords /></div></div>
          <div className="hero-copy"><span className="eyebrow"><Sparkles size={15} /> Assistente de mesa</span>
            <h1>Éther<br /><em>Companion</em></h1>
            <p>Controle vida, Pilhas e turnos enquanto o duelo acontece com suas cartas físicas.</p>
            <div className="hero-actions"><Button variant="primary" onClick={() => go('setup')}><Swords size={19} /> Nova partida</Button>
              {summary && <Button onClick={() => go('table')}><Clock3 size={17} /> Continuar partida</Button>}
            </div>
          </div>
        </section>
        <section className="navigation" aria-label="Menu principal">
          <div className="section-heading"><h2>Menu da mesa</h2><div /></div>
          <div className="nav-grid">
            {summary ? <button className="nav-tile" onClick={() => go('table')}><Clock3 /><span><strong>Continuar partida</strong><small>{summary.players[0].name} × {summary.players[1].name}</small></span><ChevronRight className="chevron" /></button>
              : <div className="nav-tile subdued"><Clock3 /><span><strong>Continuar partida</strong><small>Nenhuma partida em andamento</small></span></div>}
            <button className="nav-tile" onClick={() => go('history')}><History /><span><strong>Histórico de partidas</strong><small>{saved.past.length} partidas salvas</small></span><ChevronRight className="chevron" /></button>
            <a className="nav-tile" href="https://ethertcg.com.br/LearnToPlay" target="_blank" rel="noreferrer"><BookOpen /><span><strong>Manual do jogo</strong><small>Guia oficial do Éther TCG</small></span><ChevronRight className="chevron" /></a>
            <button className="nav-tile" onClick={() => go('settings')}><Settings2 /><span><strong>Configurações</strong><small>Orientação, Pilhas e instalação</small></span><ChevronRight className="chevron" /></button>
            <button className="nav-tile" onClick={() => go('decks')}><LibraryBig /><span><strong>Meus decks</strong><small>Cadastrar e editar baralhos</small></span><ChevronRight className="chevron" /></button>
            {deferred.map(({ title, icon: Icon, description, phase }) => <div className="nav-tile subdued" key={title}><Icon /><span><strong>{title}</strong><small>{description}</small></span><span className="phase">{phase}</span></div>)}
          </div>
        </section>
        <div className="local-note"><WifiOff size={17} /> {ready ? 'Pronto para jogar offline' : 'Partidas salvas neste dispositivo'} <span /> <Users size={17} /> Dois jogadores em um dispositivo</div>
      </> : <>
        <div className="page-title"><Button variant="ghost" onClick={() => go('home')}>Voltar ao menu</Button><h1>{titles[view]}</h1></div>
        {view === 'setup' && <Setup hasActive={!!saved.active} decks={saved.decks} start={timeline => { commit({ ...saved, active: timeline }); go('table'); }} />}
        {view === 'table' && saved.active && <Table timeline={saved.active} resources={saved.resources} flipped={saved.flipped}
          send={action => { if (saved.active) commit({ ...saved, active: dispatch(saved.active, action) }); }}
          step={direction => { if (saved.active) commit({ ...saved, active: travel(saved.active, direction) }); }}
          archive={() => { if (saved.active) { commit({ ...saved, active: null, past: [saved.active, ...saved.past] }); go('history'); } }} />}
        {view === 'decks' && <DeckLibrary decks={saved.decks} save={decks => commit({ ...saved, decks }, true)} />}
        {view === 'history' && <section className="surface past">
          {saved.past.length === 0 ? <p><ScrollText size={22} /> Nenhuma partida encerrada foi salva.</p> : saved.past.map((timeline, index) => {
            const game = current(timeline);
            return <details key={index}><summary><Shield size={17} /> {game.players[0].name} × {game.players[1].name} <ChevronRight size={16} /></summary>
              <p>{new Date(game.startedAt).toLocaleDateString('pt-BR')} · {game.turn} turnos · {duration((game.endedAt ?? game.startedAt) - game.startedAt)}</p>
              <p>{game.winner === null ? 'Sem vencedor' : 'Vencedor: ' + game.players[game.winner].name}</p>
              <Actions timeline={timeline} /></details>;
          })}
        </section>}
        {view === 'settings' && <section className="surface settings">
          <h2>Modo Mesa</h2><label className="check"><input type="checkbox" checked={saved.flipped} onChange={event => commit({ ...saved, flipped: event.target.checked })} /> Rotacionar a área do jogador 2 em 180°</label>
          <h2>Tipos de Pilhas</h2><p>{saved.resources.join(' · ')}</p>
          <form onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get('resource') ?? '').trim();
            if (!name || saved.resources.some(resource => resource.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) { setError('Informe um tipo de Pilha diferente dos cadastrados.'); return; }
            commit({ ...saved, resources: [...saved.resources, name] });
            event.currentTarget.reset();
          }}><label>Nova Pilha<input name="resource" required maxLength={32} /></label><Button type="submit"><Plus size={16} /> Cadastrar Pilha</Button></form>
          <h2>Instalação</h2>
          {install ? <Button variant="primary" onClick={async () => { await install.prompt(); await install.userChoice; setInstall(null); }}><Download size={17} /> Instalar aplicativo</Button>
            : <p><CircleHelp size={17} /> Abra o menu do navegador e selecione Instalar aplicativo ou Adicionar à Tela de Início, quando disponível.</p>}
          <p>{ready ? 'Conteúdo offline pronto neste dispositivo.' : 'O modo offline fica disponível depois que a versão de produção conclui o primeiro carregamento.'}</p>
        </section>}
      </>}
    </main>
    <footer><div><Flame size={17} /> <span>Desenvolvido por <strong>Capivara Tech</strong></span></div><span>Aplicativo independente para Éther TCG</span></footer>
  </div>;
}
