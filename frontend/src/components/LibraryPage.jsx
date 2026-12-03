import React from 'react';
import { Icon } from './Icon.jsx';
import { stageLabel } from '../generation.js';

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export function formatTime(seconds) {
  const elapsed = Math.floor(seconds || 0);
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
}

export function BookList({ jobs, onPlay, onRetry, onDelete, deletingIds = [], deleteError = '' }) {
  return (
    <ul className="panel book-list">
      {jobs.map((job) => (
        <li className="book-row" key={job.id}>
          <div className="book-info">
            <strong>{job.title}</strong>
            <div className="book-meta">
              <time dateTime={new Date(job.createdAt).toISOString()}>{dateFormat.format(job.createdAt)}</time>
              <span>{job.minutes} min target</span>
            </div>
          </div>
          <div className="book-actions">
            {job.status === 'ready' && (
              <>
                <span className="book-status status-ready">{job.remote ? 'Ready' : `${formatTime(job.seconds)} sample`}</span>
                <button className="icon-button book-play" type="button" onClick={() => onPlay(job)} aria-label={`Play ${job.title}`}>
                  <Icon name="play" size={18} />
                </button>
              </>
            )}
            {job.status === 'generating' && <span className="book-status status-generating">{stageLabel(job)}…</span>}
            {job.status === 'failed' && (
              <>
                <span className="book-status status-failed">Failed</span>
                <button className="button button-secondary" type="button" onClick={() => onRetry(job)}>Use prompt</button>
              </>
            )}
            {job.status !== 'generating' && onDelete && (
              <button
                className="icon-button book-delete"
                type="button"
                onClick={() => onDelete(job)}
                disabled={deletingIds.includes(job.id)}
                aria-label={`Delete ${job.title}`}
                title="Delete audiobook"
              >
                <Icon name="trash" size={18} />
              </button>
            )}
          </div>
        </li>
      ))}
      {deleteError && <li className="book-delete-error" role="alert">{deleteError}</li>}
    </ul>
  );
}

export function LibraryPage({ jobs, onPlay, onRetry, onDelete, deletingIds, deleteError }) {
  return (
    <>
      <header className="page-heading">
        <h1>Library</h1>
        <p>Find your generations and pick up a listen.</p>
      </header>
      {jobs.length > 0 ? (
        <BookList jobs={jobs} onPlay={onPlay} onRetry={onRetry} onDelete={onDelete} deletingIds={deletingIds} deleteError={deleteError} />
      ) : (
        <section className="panel empty-library">
          <h2>Your library is empty</h2>
          <a className="button button-primary" href="#/create">Create an audiobook</a>
        </section>
      )}
    </>
  );
}
