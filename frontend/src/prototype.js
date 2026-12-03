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

const now = Date.now();
const day = 24 * 60 * 60 * 1000;
const samples = [
  {
    id: 'sample-trees',
    title: 'The secret life of trees',
    prompt: ideas[0].prompt,
    icon: 'leaf',
    minutes: 10,
    createdAt: now - day,
    status: 'ready',
    audio: 'trees.mp3',
    seconds: 17.06,
  },
  {
    id: 'sample-jazz',
    title: 'How jazz found its voice',
    prompt: ideas[1].prompt,
    icon: 'music',
    minutes: 15,
    createdAt: now - 3 * day,
    status: 'ready',
    audio: 'jazz.mp3',
    seconds: 16.54,
  },
  {
    id: 'sample-dreams',
    title: 'Why we dream',
    prompt: ideas[2].prompt,
    icon: 'moon',
    minutes: 20,
    createdAt: now - 5 * day,
    status: 'failed',
  },
];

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
  const jobs = readPreference('library', samples);
  return Array.isArray(jobs) ? advanceJobs(jobs) : samples;
}

export function advanceJobs(jobs) {
  const currentTime = Date.now();
  let updated = false;
  const next = jobs.map((job) => {
    if (job.status !== 'generating') return job;

    const stage = Math.max(0, Math.floor((currentTime - job.createdAt) / stageDuration));
    if (stage === job.stage) return job;
    updated = true;
    if (stage >= stages.length) return { ...job, status: 'ready' };
    return { ...job, stage };
  });
  return updated ? next : jobs;
}

export function makeJob(prompt, minutes, provider) {
  const idea = ideas.find((item) => item.prompt === prompt);
  const topic = prompt.replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  const shortened = topic.length > 80 ? `${topic.slice(0, 77).trimEnd()}…` : topic;
  return {
    id: crypto.randomUUID(),
    title: idea?.label ?? (shortened || prompt),
    prompt,
    minutes,
    provider,
    createdAt: Date.now(),
    status: 'generating',
    stage: 0,
    icon: idea?.icon ?? 'book',
    audio: 'preview.mp3',
    seconds: 13.53,
  };
}
