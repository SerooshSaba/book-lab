import React from 'react';
import { stageLabel } from '../generation.js';
import { Icon } from './Icon.jsx';
import { NarrationModal } from './NarrationModal.jsx';
import { TargetLengthModal, WritingModelModal } from './PickerModals.jsx';
import { ideas, providers, stages } from '../prototype.js';

export function CreatePage({
  prompt, setPrompt, provider, voiceId, onVoiceChange, voiceCatalog, voiceError, voicesLoading, onReloadVoices,
  writingModel, modelCatalog, modelError, modelsLoading, onReloadModels,
  onWritingModelChange, minutes, onMinutesChange, job, submitting, error, onCreate, onReset, onRetry, onPlay,
}) {
  const promptField = React.useRef(null);
  const [modal, setModal] = React.useState(null);
  const selectedVoice = voiceCatalog?.[provider].voices.find((voice) => voice.id === voiceId);

  function submit(event) {
    event.preventDefault();
    if (prompt.trim()) onCreate();
  }

  function chooseIdea(idea) {
    setPrompt(idea.prompt);
    promptField.current?.focus();
  }

  function closeModal() {
    setModal(null);
  }

  return (
    <>
      <header className="create-hero">
        <h1>What are you<br /><span>curious about?</span></h1>
        <p>Turn a topic or question into a nonfiction audiobook.</p>
      </header>

      {job ? (
        <GenerationCard job={job} onReset={onReset} onRetry={onRetry} onPlay={onPlay} />
      ) : (
        <>
          <form className="panel composer" onSubmit={submit}>
            <div className="composer-field">
              <label htmlFor="topic">Your topic</label>
              <textarea
                id="topic"
                ref={promptField}
                rows={4}
                maxLength={1000}
                required
                disabled={submitting}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="What would you like to learn about?"
                aria-describedby="topic-limit"
              />
              <span className="character-count" id="topic-limit">{prompt.length} / 1,000</span>
            </div>
            <div className="composer-tools">
              <div className="composer-options">
                <PickerButton id="target-minutes" label="Target length" icon="clock" value={`${minutes} minutes`} disabled={submitting} onOpen={setModal} />
                <PickerButton id="writing-model" label="Writing model" icon="sparkle" value={writingModel || (modelsLoading ? 'Loading models…' : 'Choose a model')} disabled={submitting} onOpen={setModal} />
                <PickerButton id="narration" label="Narration" icon="headphones" value={selectedVoice ? `${providers[provider]} · ${selectedVoice.name.split(' - ', 1)[0]}` : providers[provider]} disabled={submitting} onOpen={setModal} />
              </div>
              <button className="button button-primary create-button" type="submit" disabled={submitting || modelsLoading || !prompt.trim()}>
                <Icon name="sparkle" size={19} />
                {submitting ? 'Starting…' : 'Create audiobook'}
              </button>
            </div>
          </form>
          {error && <p className="create-error" role="alert">{error}</p>}
          {modal?.id === 'target-minutes' && (
            <TargetLengthModal trigger={modal.trigger} onClose={closeModal} minutes={minutes} onSelect={(value) => { onMinutesChange(value); closeModal(); }} />
          )}
          {modal?.id === 'writing-model' && (
            <WritingModelModal trigger={modal.trigger} onClose={closeModal} model={writingModel} catalog={modelCatalog} loading={modelsLoading} error={modelError} onRetry={onReloadModels} onSelect={(value) => { onWritingModelChange(value); closeModal(); }} />
          )}
          {modal?.id === 'narration' && (
            <NarrationModal trigger={modal.trigger} onClose={closeModal} catalog={voiceCatalog} loading={voicesLoading} error={voiceError} onRetry={onReloadVoices} provider={provider} voiceId={voiceId} onSelect={(value, voice) => { onVoiceChange(value, voice); closeModal(); }} />
          )}

          <section className="idea-list" aria-label="Example prompts">
            <span>Try an idea</span>
            {ideas.map((idea) => (
              <button className="idea" key={idea.label} type="button" disabled={submitting} onClick={() => chooseIdea(idea)}>
                <Icon name={idea.icon} size={17} />{idea.label}
              </button>
            ))}
          </section>
        </>
      )}
    </>
  );
}

function PickerButton({ id, label, icon, value, disabled, onOpen }) {
  return (
    <div className="composer-picker">
      <span id={`${id}-label`}>{label}</span>
      <button className="picker-trigger" id={id} type="button" aria-haspopup="dialog" aria-labelledby={`${id}-label ${id}-value`} disabled={disabled} onClick={(event) => onOpen({ id, trigger: event.currentTarget })}>
        <Icon name={icon} size={17} />
        <span id={`${id}-value`}>{value}</span>
        <Icon name="chevron" size={15} />
      </button>
    </div>
  );
}

function GenerationCard({ job, onReset, onRetry, onPlay }) {
  const isReady = job.status === 'ready';
  const isFailed = job.status === 'failed';
  const heading = isReady
    ? (job.remote ? 'Your audiobook is ready' : 'Your audio preview is ready')
    : (isFailed ? 'Audiobook generation failed' : 'Creating your audiobook');
  return (
    <section className="panel generation-card" aria-labelledby="generation-heading">
      <span className="generation-icon"><Icon name={isReady ? 'check' : 'wave'} size={28} /></span>
      <div className="generation-copy" aria-live="polite" aria-atomic="true">
        <h2 id="generation-heading">{heading}</h2>
        <p className="generation-title">{job.title}</p>
        <p className="generation-detail">
          {job.minutes} min target <span aria-hidden="true">·</span> {providers[job.provider]}
          {job.writingModel && <> <span aria-hidden="true">·</span> {job.writingModel}</>}
        </p>
        {isFailed && <p className="create-error">{job.error}</p>}
        {!isReady && !isFailed && <p className="generation-stage">{stageLabel(job)}…</p>}
      </div>
      {isReady && (
        <div className="generation-actions">
          <button className="button button-primary" type="button" onClick={() => onPlay(job)}>
            <Icon name="play" size={17} /> {job.remote ? 'Play audiobook' : 'Play preview'}
          </button>
          <button className="button button-secondary" type="button" onClick={onReset}>Create another</button>
        </div>
      )}
      {isFailed && (
        <div className="generation-actions">
          <button className="button button-primary" type="button" onClick={() => onRetry(job)}>Use prompt again</button>
        </div>
      )}
      {!isReady && !isFailed && (
        <progress value={job.remote ? undefined : job.stage} max={stages.length} aria-label="Generation progress" />
      )}
    </section>
  );
}
