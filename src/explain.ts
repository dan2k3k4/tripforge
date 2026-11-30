import { PLACES } from './data/themes.ts';
import { mountGlobe } from './globe.ts';
// Inlined as a data: URI on purpose. Cloudflare Pages answers Range requests with the whole file (200, not 206),
// so a plain <audio src> is not seekable in Chrome: every jump went back to 0:00. In memory it seeks anywhere.
import AUDIO from './assets/explain.mp3?inline';

// The one-minute pitch: switches the stage's scenes and the caption in time with the voiceover.
// Cue times were read off the pauses in src/assets/explain.mp3 (ffmpeg silencedetect). Re-time them if the audio changes.
const CUES: [time: number, scene: number, caption: string][] = [
  [0, 1, 'Planning a trip with AI should be easy.'],
  [2.4, 1, 'But a blank chat box does not know your dates, who is coming, or what you love.'],
  [7.7, 2, 'That is where TripForge comes in.'],
  [10.2, 2, 'Answer a few quick questions: where you are going, when, who is going with you, and what you enjoy.'],
  [16.9, 3, 'TripForge turns your answers into one ready-made prompt.'],
  [20.8, 3, 'Copy it, and paste it into the AI you already use, like ChatGPT, Claude or Gemini.'],
  [27.6, 4, 'Your AI researches the trip with you, asks a few questions,'],
  [32.9, 4, 'then builds your planner: day-by-day plans, weather, webcams, runs, hikes and packing lists.'],
  [38.3, 5, 'It is private by design.'],
  [40.0, 5, 'Nothing you type leaves your browser, and your AI is told never to ask for booking codes or passport details.'],
  [46.2, 6, 'Not sure where to go?'],
  [47.5, 6, 'Spin the wheel, or wander the globe.'],
  [50.0, 7, 'TripForge. Free, no sign-up.'],
  [52.85, 7, 'So, where to next?'],
];

const player = document.querySelector<HTMLElement>('.ex-player')!;
const stage = player.querySelector<HTMLElement>('.ex-stage')!;
const scenes = [...stage.querySelectorAll<HTMLElement>('.ex-scene')];
const audio = player.querySelector<HTMLAudioElement>('[data-audio]')!;
const caption = player.querySelector<HTMLElement>('[data-caption]')!;
const seek = player.querySelector<HTMLInputElement>('[data-seek]')!;
const time = player.querySelector<HTMLElement>('[data-time]')!;
const label = player.querySelector<HTMLElement>('[data-play-label]')!;
let dragging = false;
audio.src = AUDIO;

// ponytail: the real home-page globe; it pauses itself while its scene is hidden (IntersectionObserver).
mountGlobe({ canvas: stage.querySelector('.ex-globe')!, places: PLACES, onPick: () => {}, onHover: () => {} });

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const total = () => (Number.isFinite(audio.duration) ? audio.duration : Number(seek.max));

function show(scene: number) {
  if (stage.dataset.scene === String(scene)) return;
  stage.dataset.scene = String(scene);
  // Toggling `hidden` (display: none) restarts each scene's CSS animations.
  scenes.forEach((el, i) => (el.hidden = i !== scene));
}

function sync() {
  const t = audio.currentTime;
  const cue = CUES.findLast(([at]) => at <= t) ?? CUES[0];
  show(cue[1]);
  caption.textContent = cue[2];
  if (!dragging) seek.value = String(t);
  seek.setAttribute('aria-valuetext', `${fmt(t)} of ${fmt(total())}`);
  time.textContent = `${fmt(t)} / ${fmt(total())}`;
}

function setState(state: 'idle' | 'playing' | 'paused' | 'ended') {
  player.dataset.state = state;
  label.textContent = state === 'playing' ? 'Pause' : state === 'ended' ? 'Replay' : state === 'paused' ? 'Resume' : 'Play';
}

for (const btn of player.querySelectorAll('[data-play]')) {
  btn.addEventListener('click', () => {
    if (!audio.paused) return audio.pause();
    audio.play().catch(() => {
      caption.textContent = 'The audio could not play. Read the script below instead.';
    });
  });
}

function metadata() {
  seek.max = String(audio.duration);
  time.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
}
audio.addEventListener('loadedmetadata', metadata);
// A cached file can finish loading metadata before this module runs.
if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) metadata();
audio.addEventListener('play', () => setState('playing'));
audio.addEventListener('pause', () => !audio.ended && setState('paused'));
audio.addEventListener('ended', () => setState('ended'));
audio.addEventListener('timeupdate', sync);
// While the thumb is dragged, playback must not pull it back.
seek.addEventListener('pointerdown', () => (dragging = true));
addEventListener('pointerup', () => (dragging = false));
addEventListener('pointercancel', () => (dragging = false));
seek.addEventListener('input', () => {
  audio.currentTime = Number(seek.value);
  if (player.dataset.state === 'idle' || player.dataset.state === 'ended') setState('paused');
  sync();
});
