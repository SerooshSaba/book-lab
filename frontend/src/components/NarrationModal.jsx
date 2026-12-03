import React, { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Modal } from './Modal.jsx';

const narrationProviders = [['openai', 'OpenAI'], ['elevenlabs', 'ElevenLabs']];

export function NarrationModal({ trigger, onClose, catalog, loading, error, onRetry, provider, voiceId, onSelect }) {
  const [currentProvider, setCurrentProvider] = useState(provider);
  const [choices, setChoices] = useState({ [provider]: voiceId });
  const [query, setQuery] = useState('');
  const [playing, setPlaying] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const audio = useRef(null);
  const request = useRef(0);
  const group = useId();
  const current = catalog?.[currentProvider];
  const selected = current?.voices.find((voice) => voice.id === (choices[currentProvider] || current.default));
  const voices = current?.voices.filter((voice) => voice.name.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    const player = audio.current;
    return () => {
      request.current += 1;
      player.pause();
      player.removeAttribute('src');
      player.load();
    };
  }, []);

  function stopPreview() {
    request.current += 1;
    audio.current.pause();
    setPlaying(null);
    setPreviewError('');
  }

  function switchProvider(value) {
    if (value === currentProvider) return;
    stopPreview();
    setQuery('');
    setCurrentProvider(value);
  }

  async function togglePreview(voice) {
    stopPreview();
    if (playing === voice.id) return;
    const requestId = request.current;
    audio.current.src = voice.preview_url;
    setPlaying(voice.id);
    try {
      await audio.current.play();
    } catch {
      if (request.current !== requestId) return;
      setPreviewError(`Couldn’t play the preview for ${voice.name}. Try again.`);
      setPlaying(null);
    }
  }

  return (
    <Modal title="Narration" trigger={trigger} onClose={onClose} wide>
      <div className="narration-controls">
        <div className="narration-providers" role="group" aria-label="Narration provider">
          {narrationProviders.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={currentProvider === value} onClick={() => switchProvider(value)}>
              {label}
            </button>
          ))}
        </div>
        {current?.voices.length > 10 && (
          <input className="voice-search" type="search" aria-label="Search voices" placeholder="Search voices" value={query} onChange={(event) => setQuery(event.target.value)} />
        )}
      </div>
      {loading && <p className="modal-message" role="status">Loading narration voices…</p>}
      {error && (
        <div className="modal-state">
          <p className="modal-message" role="alert">{error}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {voices?.length === 0 && <p className="modal-message" role="status">{query.trim() ? 'No matching voices.' : 'No voices are available for this provider.'}</p>}
      {voices?.length > 0 && (
        <ul className="voice-list" aria-label="Narration voices">
          {voices.map((voice) => {
            const [name, description] = voice.name.split(' - ', 2);
            const isPlaying = playing === voice.id;
            return (
              <li className="voice-row" key={voice.id}>
                <label className="voice-option">
                  <input type="radio" name={group} checked={selected?.id === voice.id} onChange={() => setChoices({ ...choices, [currentProvider]: voice.id })} />
                  <span><strong>{name}</strong>{description && <small>{description}</small>}</span>
                </label>
                <button className="icon-button voice-preview" type="button" aria-label={`${isPlaying ? 'Pause' : 'Play'} ${name} preview`} onClick={() => togglePreview(voice)}>
                  <Icon name={isPlaying ? 'pause' : 'play'} size={17} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <audio ref={audio} preload="none" onEnded={stopPreview} />
      {previewError && <p className="modal-message" role="alert">{previewError}</p>}
      <footer className="narration-footer">
        <p>{currentProvider === 'elevenlabs' ? <>AI-generated with <a href="https://elevenlabs.io/" target="_blank" rel="noreferrer">elevenlabs.io</a></> : 'AI-generated voices'}</p>
        <button className="button button-primary" type="button" disabled={!selected} onClick={() => onSelect(currentProvider, selected.id)}>Use voice</button>
      </footer>
    </Modal>
  );
}
