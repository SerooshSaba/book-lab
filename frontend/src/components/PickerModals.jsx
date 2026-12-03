import React from 'react';
import { targetMinuteOptions } from '../generation.js';
import { Icon } from './Icon.jsx';
import { Modal } from './Modal.jsx';

function PickerOptions({ options, selected, onSelect, label }) {
  return (
    <ul className="picker-options">
      {options.map((value) => (
        <li key={value}>
          <button className="picker-option" type="button" aria-pressed={value === selected} onClick={() => onSelect(value)}>
            {label(value)}
            {value === selected && <Icon name="check" size={18} />}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TargetLengthModal({ trigger, onClose, minutes, onSelect }) {
  return (
    <Modal title="Target length" trigger={trigger} onClose={onClose}>
      <PickerOptions options={targetMinuteOptions} selected={minutes} onSelect={onSelect} label={(value) => `${value} minutes`} />
    </Modal>
  );
}

export function WritingModelModal({ trigger, onClose, model, catalog, loading, error, onSelect, onRetry }) {
  return (
    <Modal title="Writing model" trigger={trigger} onClose={onClose}>
      {loading && <p className="modal-message" role="status">Loading writing models…</p>}
      {error && (
        <div className="modal-state">
          <p className="modal-message" role="alert">{error}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {catalog?.needs_key && <p className="modal-message">Save an OpenAI API key in <a href="#/settings">Settings</a> to see your writing models.</p>}
      {catalog?.models.length === 0 && !catalog.needs_key && <p className="modal-message">Your OpenAI key has no available Book Lab writing models.</p>}
      {catalog?.models.length > 0 && <PickerOptions options={catalog.models} selected={model} onSelect={onSelect} label={(value) => value} />}
    </Modal>
  );
}
