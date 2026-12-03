import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { formatTime } from './LibraryPage.jsx';

const speeds = [0.75, 1, 1.25, 1.5, 2];

export function AudioPlayer({ book, requestId, onClose }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [failed, setFailed] = useState(false);
  const [remoteAudio, setRemoteAudio] = useState(null);
  const source = book.remote ? remoteAudio : `${import.meta.env.BASE_URL}audio/${book.audio}`;

  useEffect(() => {
    if (!book.audioUrl) return;
    const controller = new AbortController();
    let objectUrl;
    async function loadAudio() {
      try {
        const response = await fetch(book.audioUrl, { signal: controller.signal });
        if (!response.ok) throw new Error('Audio is unavailable.');
        const file = await response.blob();
        if (controller.signal.aborted) return;
        // A blob URL supports seeking even when the backend sends the whole MP3 at once.
        objectUrl = URL.createObjectURL(file);
        setRemoteAudio(objectUrl);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    loadAudio();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [book.audioUrl]);

  useEffect(() => {
    if (source) audio.current.play().catch(() => {});
  }, [requestId, source]);

  function toggle() {
    if (audio.current.paused) {
      audio.current.play().catch(() => setFailed(true));
    } else {
      audio.current.pause();
    }
  }

  function seek(seconds) {
    const position = Math.min(Math.max(seconds, 0), duration);
    audio.current.currentTime = position;
    setElapsed(position);
  }

  function changeRate(event) {
    const speed = Number(event.target.value);
    audio.current.playbackRate = speed;
    setRate(speed);
  }

  return (
    <section className="audio-player" aria-label="Audiobook player">
      <audio
        ref={audio}
        src={source ?? undefined}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
        onPlay={() => { setPlaying(true); setFailed(false); }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
      />
      <div className="player-header">
        <div className="player-title">
          <strong>{book.title}</strong>
          <span>{book.remote ? 'AI-generated narration' : 'Sample audio'}</span>
        </div>
        <button className="icon-button player-toggle" type="button" onClick={toggle} disabled={!source} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} size={20} />
        </button>
        <button className="icon-button player-close" type="button" onClick={onClose} aria-label="Close player">
          <Icon name="close" size={19} />
        </button>
      </div>
      <div className="player-controls">
        <span className="player-time">{formatTime(elapsed)}</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={elapsed}
          disabled={!duration}
          aria-label="Playback position"
          aria-valuetext={`${formatTime(elapsed)} of ${formatTime(duration)}`}
          onChange={(event) => seek(Number(event.target.value))}
        />
        <span className="player-time">{formatTime(duration)}</span>
        <div className="player-options">
          <button className="icon-button" type="button" onClick={() => seek(elapsed - 15)} disabled={!duration} aria-label="Skip back 15 seconds">−15s</button>
          <button className="icon-button" type="button" onClick={() => seek(elapsed + 15)} disabled={!duration} aria-label="Skip forward 15 seconds">+15s</button>
          <div className="select-control speed-select">
            <select value={rate} aria-label="Playback speed" onChange={changeRate}>
              {speeds.map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
            </select>
            <Icon name="chevron" size={14} />
          </div>
        </div>
      </div>
      {failed && <p className="player-error" role="alert">{source ? 'The audio could not play. Try pressing Play again.' : 'Couldn’t load the audiobook. Close the player and reopen it to retry.'}</p>}
    </section>
  );
}
