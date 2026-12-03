import React from 'react';
import { Icon } from './Icon.jsx';
import { ideas, providers, stages } from '../prototype.js';

const lengths = Array.from({ length: 12 }, (_, index) => 5 * (index + 1));

export function CreatePage({ prompt, setPrompt, minutes, setMinutes, provider, job, onCreate, onReset, onPlay }) {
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
        <div>
          <h1>What are you<br /><span>curious about?</span></h1>
          <p>Turn a topic or question into a nonfiction audiobook.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="art-orbit" />
          <span className="art-orbit art-orbit-inner" />
          <span className="art-book art-book-back" />
          <span className="art-book art-book-front">
            <Icon name="book" size={45} />
            <span className="art-book-lines" />
          </span>
          <span className="art-audio"><Icon name="wave" size={29} /></span>
          <span className="art-sparkle"><Icon name="sparkle" size={29} /></span>
        </div>
      </header>

      {job ? (
        <GenerationCard job={job} onReset={onReset} onPlay={onPlay} />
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
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="What would you like to learn about?"
                aria-describedby="topic-limit"
              />
              <span className="character-count" id="topic-limit">{prompt.length} / 1,000</span>
            </div>
            <div className="composer-tools">
              <div className="composer-options">
                <div className="length-setting">
                  <label htmlFor="length">Target length</label>
                  <div className="select-control length-select">
                    <Icon name="clock" size={16} />
                    <select id="length" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
                      {lengths.map((length) => <option key={length} value={length}>{length} min</option>)}
                    </select>
                    <Icon name="chevron" size={15} />
                  </div>
                </div>
                <div className="provider-setting">
                  <span>Narration</span>
                  <a className="provider-link" href="#/settings" aria-label={`Change narration provider, currently ${providers[provider]}`}>
                    <Icon name="headphones" size={17} />
                    {providers[provider]}
                  </a>
                </div>
              </div>
              <button className="button button-primary create-button" type="submit" disabled={!prompt.trim()}>
                <Icon name="sparkle" size={19} />
                Create audiobook
              </button>
            </div>
          </form>

          <section className="idea-list" aria-label="Example prompts">
            <span>Try an idea</span>
            {ideas.map((idea) => (
              <button className="idea" key={idea.label} type="button" onClick={() => chooseIdea(idea)}>
                <Icon name={idea.icon} size={17} />{idea.label}
              </button>
            ))}
          </section>
        </>
      )}
    </>
  );
}

function GenerationCard({ job, onReset, onPlay }) {
  const isReady = job.status === 'ready';
  return (
    <section className="panel generation-card" aria-labelledby="generation-heading">
      <span className="generation-icon"><Icon name={isReady ? 'check' : 'wave'} size={28} /></span>
      <div className="generation-copy" aria-live="polite" aria-atomic="true">
        <h2 id="generation-heading">{isReady ? 'Your audio preview is ready' : 'Creating your audiobook'}</h2>
        <p className="generation-title">{job.title}</p>
        <p className="generation-detail">{job.minutes} min target <span aria-hidden="true">·</span> {providers[job.provider]}</p>
        {!isReady && <p className="generation-stage">{stages[job.stage]}…</p>}
      </div>
      {isReady ? (
        <div className="generation-actions">
          <button className="button button-primary" type="button" onClick={() => onPlay(job)}>
            <Icon name="play" size={17} /> Play preview
          </button>
          <button className="button button-secondary" type="button" onClick={onReset}>Create another</button>
        </div>
      ) : (
        <progress value={job.stage} max={stages.length} aria-label="Completed generation stages" />
      )}
    </section>
  );
}
