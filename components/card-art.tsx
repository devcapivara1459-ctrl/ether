'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { validCardArt } from '../lib/decks';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function CardArtFields({ art, onChange, onBusy }: { art: string; onChange: (value: string) => void; onBusy: (busy: boolean) => void }) {
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const local = art.startsWith('data:');
  return <details className="card-art-fields">
    <summary>{art ? 'Editar arte' : 'Adicionar arte'}</summary>
    <label>URL autorizada da imagem<input type="text" inputMode="url" maxLength={2048} placeholder="https://" value={local ? '' : art}
      disabled={reading} onChange={event => { setError(''); onChange(event.target.value); }} /></label>
    <label>Arquivo da imagem<input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading} onChange={event => {
      const field = event.currentTarget;
      const file = field.files?.[0];
      field.value = '';
      if (!file) return;
      if (!imageTypes.includes(file.type) || file.size > 180 * 1024) {
        setError('Escolha uma imagem JPG, PNG ou WebP de até 180 KB.');
        return;
      }
      const reader = new FileReader();
      setReading(true);
      onBusy(true);
      setError('');
      reader.onload = () => {
        if (typeof reader.result === 'string' && validCardArt(reader.result)) onChange(reader.result);
        else setError('Não foi possível ler a imagem.');
      };
      reader.onerror = () => setError('Não foi possível ler a imagem.');
      reader.onloadend = () => { setReading(false); onBusy(false); };
      reader.readAsDataURL(file);
    }} /></label>
    {reading && <p role="status">Lendo imagem…</p>}
    {local && <p>Arquivo anexado. Salve o deck para guardar a imagem no navegador.</p>}
    {error && <p className="notice" role="alert">{error}</p>}
    {art && <Button disabled={reading} onClick={() => { setError(''); onChange(''); }}>Remover arte</Button>}
  </details>;
}

function CardArtImage({ src, alt, lazy }: { src: string; alt: string; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="card-art-fallback">Arte indisponível</span>;
  // eslint-disable-next-line @next/next/no-img-element -- A imagem é um arquivo local ou uma URL informada pelo jogador.
  return <img src={src} alt={alt} loading={lazy ? 'lazy' : 'eager'} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export function CardArtPreview({ art, name }: { art: string; name: string }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (open && element && !element.open) element.showModal();
  }, [open]);

  if (!validCardArt(art)) return null;
  return <>
    <button type="button" className="card-art-thumb" aria-label={'Ampliar arte de ' + name} onClick={() => setOpen(true)}>
      <CardArtImage key={art} src={art} alt="" lazy />
    </button>
    {open && <dialog className="card-art-dialog" ref={dialog} aria-label={'Arte de ' + name} onClose={() => setOpen(false)}>
      <div className="deck-heading"><h3>{name}</h3><Button onClick={() => dialog.current?.close()}>Fechar</Button></div>
      <CardArtImage src={art} alt={'Arte de ' + name} />
    </dialog>}
  </>;
}
