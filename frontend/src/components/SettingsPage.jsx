import React, { useEffect, useState } from 'react';
import { Icon } from './Icon.jsx';
import { providers } from '../prototype.js';

const keyStatus = {
  saved: 'Saved',
  environment: 'Configured by the server',
  missing: 'No key saved',
};

async function requestKeys(path = '', options = {}) {
  const response = await fetch(`/api/settings/keys${path}`, { cache: 'no-store', ...options });
  if (!response.ok) throw new Error('API key request failed');
  return response.json();
}

export function SettingsPage({ provider, onProviderChange }) {
  return (
    <>
      <header className="page-heading">
        <h1>Settings</h1>
        <p>Choose how your audiobooks will be narrated.</p>
      </header>

      <section className="panel settings-panel" aria-labelledby="narration-heading">
        <div className="settings-heading">
          <span className="section-icon"><Icon name="headphones" size={22} /></span>
          <div>
            <h2 id="narration-heading">Narration provider</h2>
            <p>This choice controls the voice used for new audiobooks.</p>
          </div>
        </div>
        <div className="provider-options" role="group" aria-labelledby="narration-heading">
          {Object.entries(providers).map(([id, label]) => (
            <label className="provider-option" key={id}>
              <input
                type="radio"
                name="narration-provider"
                value={id}
                checked={provider === id}
                onChange={() => onProviderChange(id)}
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <ApiKeySettings />
    </>
  );
}

function ApiKeySettings() {
  const [sources, setSources] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    requestKeys('', { signal: controller.signal }).then(setSources).catch(() => {
      if (controller.signal.aborted) return;
      setLoadError(true);
      setSources({});
    });
    return () => controller.abort();
  }, []);

  function updateSource(name, source) {
    setSources((current) => ({ ...current, [name]: source }));
  }

  return (
    <section className="panel settings-panel" aria-labelledby="keys-heading">
      <div className="settings-heading">
        <span className="section-icon"><Icon name="settings" size={22} /></span>
        <div>
          <h2 id="keys-heading">API keys</h2>
          <p>OpenAI writes the script for both narration options. ElevenLabs narration also requires an ElevenLabs key.</p>
        </div>
      </div>
      <div className="key-fields">
        {loadError && <p className="key-error" role="alert">Couldn’t check saved keys. Make sure the Book Lab backend is running.</p>}
        <KeyField name="openai" label="OpenAI API key" source={sources?.openai} loading={sources === null} onUpdate={updateSource} />
        <KeyField name="elevenlabs" label="ElevenLabs API key" source={sources?.elevenlabs} loading={sources === null} onUpdate={updateSource} />
      </div>
    </section>
  );
}

function KeyField({ name, label, source, loading, onUpdate }) {
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = `key-${name}`;
  const action = source === 'saved' ? 'Replace' : 'Save';

  async function updateKey(method) {
    setBusy(true);
    setError('');
    try {
      const options = { method };
      if (method === 'PUT') {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify({ key: value.trim() });
      }
      const { source: updatedSource } = await requestKeys(`/${name}`, options);
      onUpdate(name, updatedSource);
      if (method === 'PUT') {
        setValue('');
        setShow(false);
      }
    } catch {
      setError(method === 'PUT'
        ? 'Couldn’t save the key. Check the key and that the backend is running.'
        : 'Couldn’t remove the key. Make sure the backend is running.');
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!loading && !busy && value.trim()) updateKey('PUT');
  }

  return (
    <form className="key-field" onSubmit={submit}>
      <div className="key-label">
        <label htmlFor={id}>{label}</label>
        <span id={`${id}-status`} role="status">{loading ? 'Checking…' : (keyStatus[source] ?? 'Status unavailable')}</span>
      </div>
      <div className="key-control">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={4096}
          placeholder={source === 'saved' ? 'Enter a replacement key' : `Enter ${label}`}
          aria-describedby={`${id}-status`}
          value={value}
          disabled={busy}
          onChange={(event) => setValue(event.target.value)}
        />
        <button className="icon-button" type="button" onClick={() => setShow(!show)} aria-label={`${show ? 'Hide' : 'Show'} ${label}`}>
          <Icon name={show ? 'eyeOff' : 'eye'} size={20} />
        </button>
      </div>
      <div className="key-actions">
        <button className="button button-secondary" type="submit" disabled={loading || busy || !value.trim()} aria-label={`${action} ${label}`}>{action} key</button>
        {source === 'saved' && (
          <button className="button button-secondary" type="button" disabled={busy} onClick={() => updateKey('DELETE')} aria-label={`Remove ${label}`}>Remove key</button>
        )}
      </div>
      {error && <p className="key-error" role="alert">{error}</p>}
    </form>
  );
}
