export const providers = {
  elevenlabs: 'ElevenLabs',
  openai: 'OpenAI TTS',
};

export const ideas = [
  {
    label: 'The secret life of trees',
    prompt: 'How do trees and fungi work together beneath the forest floor?',
    icon: 'leaf',
  },
  {
    label: 'How jazz began',
    prompt: 'How did jazz take shape in New Orleans?',
    icon: 'music',
  },
  {
    label: 'Why we dream',
    prompt: 'What do we know about why we dream and what happens in the sleeping brain?',
    icon: 'moon',
  },
];

export const stages = ['Planning your audiobook', 'Writing the script', 'Preparing the narration'];
const stageDuration = 1800;

const exampleBookIds = new Set(['sample-trees', 'sample-jazz', 'sample-dreams']);

export function readPreference(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(`book-lab:${key}`)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function savePreference(key, value) {
  try {
    localStorage.setItem(`book-lab:${key}`, JSON.stringify(value));
  } catch {
    // The prototype also works with browser storage disabled.
  }
}

export function loadJobs() {
  const jobs = readPreference('library', []);
  if (!Array.isArray(jobs)) return [];
  return advanceJobs(jobs.filter((job) => !exampleBookIds.has(job.id)));
}

export function advanceJobs(jobs) {
  const currentTime = Date.now();
  let updated = false;
  const next = jobs.map((job) => {
    if (job.remote || job.status !== 'generating') return job;

    const stage = Math.max(0, Math.floor((currentTime - job.createdAt) / stageDuration));
    if (stage === job.stage) return job;
    updated = true;
    if (stage >= stages.length) return { ...job, status: 'ready' };
    return { ...job, stage };
  });
  return updated ? next : jobs;
}

export function makeJob(prompt, minutes, provider, jobId, writingModel, voiceId) {
  const idea = ideas.find((item) => item.prompt === prompt);
  const topic = prompt.replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  const shortened = topic.length > 80 ? `${topic.slice(0, 77).trimEnd()}…` : topic;
  return {
    id: jobId,
    title: idea?.label ?? (shortened || prompt),
    prompt,
    minutes,
    provider,
    writingModel,
    voiceId,
    createdAt: Date.now(),
    status: 'generating',
    remote: true,
    stage: 'queued',
  };
}
