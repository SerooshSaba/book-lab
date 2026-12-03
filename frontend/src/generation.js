import { stages } from './prototype.js';

export const targetMinuteOptions = [5, 10, 15, 20, 30, 40, 60];

const serverStages = {
  queued: 'Waiting to start',
  validating: 'Checking your topic',
  concept: 'Planning your audiobook',
  outline: 'Outlining the chapters',
  writing: 'Writing the script',
  narrating: 'Generating narration',
  saving: 'Saving the audiobook',
  reconnecting: 'Reconnecting to generation',
};

export function stageLabel(job) {
  return (job.remote ? serverStages[job.stage] : stages[job.stage]) ?? 'Creating your audiobook';
}

async function getCatalog(path, signal, message) {
  const response = await fetch(path, { signal, cache: 'no-store' });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === 'string' ? error.detail : message);
  }
  return response.json();
}

export function getWritingModels(signal) {
  return getCatalog('/generate/models', signal, 'Couldn’t load writing models.');
}

export function getNarrationVoices(signal) {
  return getCatalog('/generate/voices', signal, 'Couldn’t load narration voices.');
}

export async function startGeneration(prompt, provider, writingModel, minutes, voiceId) {
  const response = await fetch('/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, provider, writing_model: writingModel || undefined, minutes, voice_id: voiceId || undefined }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.job_id) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Couldn’t start generation. Make sure the backend is running.');
  }
  return body.job_id;
}

export async function getJobUpdate(id, signal) {
  const response = await fetch(`/generate/task?job_id=${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
  if (response.status === 404) return { status: 'failed', error: 'This generation could not be found. Try starting it again.' };
  if (!response.ok) throw new Error('Generation status is unavailable.');
  const job = await response.json();
  const update = { stage: job.stage };
  if (job.writing_model) update.writingModel = job.writing_model;
  if (job.voice_id) update.voiceId = job.voice_id;
  if (job.metadata?.title) update.title = job.metadata.title;
  if (job.status === 'completed' && job.audio_url) {
    return { ...update, status: 'ready', audioUrl: job.audio_url };
  }
  if (job.status === 'failed' || job.status === 'completed') {
    return { ...update, status: 'failed', error: job.error || 'The backend could not finish the audiobook.' };
  }
  return update;
}

export async function deleteGeneration(id) {
  const response = await fetch(`/generate/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Couldn’t delete this audiobook.');
  }
}
