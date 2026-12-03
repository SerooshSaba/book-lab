import React from 'react';
import { stageLabel, targetMinutes } from '../generation.js';
import { Icon } from './Icon.jsx';
import { ideas, providers, stages } from '../prototype.js';

export function CreatePage({
  prompt, setPrompt, provider, onProviderChange, writingModel, writingModels, modelsLoading,
  onWritingModelChange, job, submitting, error, onCreate, onReset, onRetry, onPlay,
}) {
  const promptField = React.useRef(null);

  function submit(event) {
    event.preventDefault();
    if (prompt.trim()) onCreate();
  }

  function chooseIdea(idea) {
    setPrompt(idea.prompt);
    promptField.current?.focus();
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
                <div className="target-duration">
                  <span>Target length</span>
                  <strong>About {targetMinutes} min</strong>
                </div>
                <div className="provider-setting">
                  <label htmlFor="writing-model">Writing model</label>
                  <div className="select-control">
                    <Icon name="sparkle" size={17} />
                    <select
                      id="writing-model"
                      value={writingModel}
                      disabled={submitting || !writingModels}
                      onChange={(event) => onWritingModelChange(event.target.value)}
                    >
                      {writingModels
                        ? writingModels.map((model) => <option key={model} value={model}>{model}</option>)
                        : <option value="">{modelsLoading ? 'Loading models…' : 'Backend default'}</option>}
                    </select>
                    <Icon name="chevron" size={15} />
                  </div>
                </div>
                <div className="provider-setting">
                  <label htmlFor="narration">Narration</label>
                  <div className="select-control">
                    <Icon name="headphones" size={17} />
                    <select id="narration" value={provider} disabled={submitting} onChange={(event) => onProviderChange(event.target.value)}>
                      {Object.entries(providers).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                    <Icon name="chevron" size={15} />
                  </div>
                </div>
              </div>
              <button className="button button-primary create-button" type="submit" disabled={submitting || modelsLoading || !prompt.trim()}>
                <Icon name="sparkle" size={19} />
                {submitting ? 'Starting…' : 'Create audiobook'}
              </button>
            </div>
          </form>
          {error && <p className="create-error" role="alert">{error}</p>}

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
