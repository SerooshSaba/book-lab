import React, { useState } from 'react';
import { Icon } from './Icon.jsx';
import { providers } from '../prototype.js';

export function SettingsPage({ provider, onProviderChange, apiKeys, onKeyChange }) {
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
            <p>This choice applies to new generations.</p>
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

      <section className="panel settings-panel" aria-labelledby="keys-heading">
        <div className="settings-heading">
          <span className="section-icon"><Icon name="settings" size={22} /></span>
          <div>
            <h2 id="keys-heading">API keys</h2>
            <p>Keys stay in this open page and clear when it reloads. The prototype plays sample audio.</p>
          </div>
        </div>
        <div className="key-fields">
          <KeyField name="openai" label="OpenAI API key" value={apiKeys.openai} onChange={onKeyChange} />
          <KeyField name="elevenlabs" label="ElevenLabs API key" value={apiKeys.elevenlabs} onChange={onKeyChange} />
        </div>
      </section>
    </>
  );
}

function KeyField({ name, label, value, onChange }) {
  const [show, setShow] = useState(false);
  const id = `key-${name}`;

  return (
    <div className="key-field">
      <label htmlFor={id}>{label}</label>
      <div className="key-control">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={`Enter ${label}`}
          value={value}
          onChange={(event) => onChange(name, event.target.value)}
        />
        <button className="icon-button" type="button" onClick={() => setShow(!show)} aria-label={`${show ? 'Hide' : 'Show'} ${label}`}>
          <Icon name={show ? 'eyeOff' : 'eye'} size={20} />
        </button>
      </div>
    </div>
  );
}
