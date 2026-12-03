import React, { useEffect, useRef, useState } from 'react';
import { AudioPlayer } from './components/AudioPlayer.jsx';
import { CreatePage } from './components/CreatePage.jsx';
import { Icon } from './components/Icon.jsx';
import { BookList, LibraryPage } from './components/LibraryPage.jsx';
import { SettingsPage } from './components/SettingsPage.jsx';
import { getJobUpdate, startGeneration, targetMinutes } from './generation.js';
import { advanceJobs, loadJobs, makeJob, providers, readPreference, savePreference } from './prototype.js';

const pages = [
  { id: 'create', name: 'Create', icon: 'create' },
  { id: 'library', name: 'Library', icon: 'library' },
  { id: 'settings', name: 'Settings', icon: 'settings' },
];

function currentPage() {
  const id = window.location.hash.slice(2);
  return pages.find((page) => page.id === id) ?? pages[0];
}

function initialProvider() {
  const saved = readPreference('provider', 'elevenlabs');
  return Object.hasOwn(providers, saved) ? saved : 'elevenlabs';
}

export function App() {
  const [page, setPage] = useState(currentPage);
  const [provider, setProvider] = useState(initialProvider);
  const [prompt, setPrompt] = useState('');
  const [jobs, setJobs] = useState(loadJobs);
  const [activeJobId, setActiveJobId] = useState(() => jobs.find((job) => job.status === 'generating')?.id ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const [player, setPlayer] = useState(null);
  const main = useRef(null);
  const previousPage = useRef(page);
  const playOrigin = useRef(null);
  const generatingJob = jobs.find((job) => job.status === 'generating');
  const remoteGeneratingId = jobs.find((job) => job.remote && job.status === 'generating')?.id;
  const previewGenerating = jobs.some((job) => !job.remote && job.status === 'generating');
  const activeJob = jobs.find((job) => job.id === activeJobId) ?? generatingJob;
  const isGenerating = Boolean(generatingJob);
  const recentJobs = jobs.filter((job) => job.status === 'ready').slice(0, 2);

  useEffect(() => {
    const onHashChange = () => setPage(currentPage());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    document.title = `${page.name} · Book Lab`;
    if (page === previousPage.current) return;
    previousPage.current = page;
    window.scrollTo(0, 0);
    main.current.focus({ preventScroll: true });
  }, [page]);

  useEffect(() => savePreference('provider', provider), [provider]);
  useEffect(() => savePreference('library', jobs), [jobs]);

  useEffect(() => {
    if (!previewGenerating) return;
    const timer = window.setInterval(() => setJobs(advanceJobs), 300);
    return () => window.clearInterval(timer);
  }, [previewGenerating]);

  useEffect(() => {
    if (!remoteGeneratingId) return;
    const controller = new AbortController();
    let timer;

    async function poll() {
      let update;
      try {
        update = await getJobUpdate(remoteGeneratingId, controller.signal);
      } catch {
        update = { stage: 'reconnecting' };
      }
      if (controller.signal.aborted) return;
      setJobs((current) => current.map((job) => job.id === remoteGeneratingId ? { ...job, ...update } : job));
      if (!update.status) timer = window.setTimeout(poll, 1500);
    }

    poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [remoteGeneratingId]);

  async function createBook() {
    const topic = prompt.trim();
    if (isGenerating || submitting || !topic) return;
    setCreateError('');
    setSubmitting(true);
    try {
      const jobId = await startGeneration(topic, provider);
      const job = makeJob(topic, targetMinutes, provider, jobId);
      setJobs((current) => [job, ...current]);
      setActiveJobId(job.id);
    } catch (error) {
      setCreateError(error instanceof TypeError ? 'Couldn’t reach the backend. Make sure it is running.' : error.message);
    } finally {
      setSubmitting(false);
    }
  }

  function resetComposer() {
    setActiveJobId(null);
    setPrompt('');
  }

  function usePrompt(job) {
    setActiveJobId(null);
    setPrompt(job.prompt);
    setCreateError('');
    if (job.remote) setProvider(job.provider);
    window.location.hash = '/create';
  }

  function play(book) {
    playOrigin.current = document.activeElement;
    setPlayer({ book, requestId: crypto.randomUUID() });
  }

  function closePlayer() {
    setPlayer(null);
    if (playOrigin.current?.isConnected) playOrigin.current.focus();
  }

  return (
    <div className={`workspace${player ? ' has-player' : ''}`}>
      <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); main.current.focus(); }}>Skip to content</a>
      <aside className="sidebar">
        <a className="brand" href="#/create" aria-label="Book Lab home">
          <span className="brand-icon"><Icon name="book" size={23} /></span>
          <span>Book Lab</span>
        </a>
        <nav className="app-nav" aria-label="Main navigation">
          {pages.map((item) => (
            <a key={item.id} href={`#/${item.id}`} aria-current={page.id === item.id ? 'page' : undefined}>
              <Icon name={item.icon} size={20} />
              {item.name}
            </a>
          ))}
        </nav>
      </aside>

      <main className={`main-content page-${page.id}`} id="main-content" tabIndex={-1} ref={main}>
        <div className="page-content">
          {page.id === 'create' && (
            <>
              <CreatePage
                prompt={prompt}
                setPrompt={setPrompt}
                provider={provider}
                onProviderChange={(value) => { setProvider(value); setCreateError(''); }}
                job={activeJob}
                submitting={submitting}
                error={createError}
                onCreate={createBook}
                onReset={resetComposer}
                onRetry={usePrompt}
                onPlay={play}
              />
              {recentJobs.length > 0 && (
                <section className="recent-library" aria-labelledby="recent-heading">
                  <div className="section-heading">
                    <h2 id="recent-heading">Recent audiobooks</h2>
                    <a href="#/library">View library</a>
                  </div>
                  <BookList jobs={recentJobs} onPlay={play} onRetry={usePrompt} />
                </section>
              )}
            </>
          )}
          {page.id === 'library' && <LibraryPage jobs={jobs} onPlay={play} onRetry={usePrompt} />}
          {page.id === 'settings' && (
            <SettingsPage provider={provider} onProviderChange={setProvider} />
          )}
        </div>
      </main>
      {player && <AudioPlayer key={player.book.id} {...player} onClose={closePlayer} />}
    </div>
  );
}
