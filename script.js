/**
 * ============================================================================
 * CONFIG — Edit all invitation, frame sequence, and contact settings here
 * ============================================================================
 */
const CONFIG = {
  // Image Sequence Settings
  // Defaulted to the existing `asset/ezgif-frame-001.jpg`..`240.jpg` files.
  // If you move frames to `assets/frames/frame_0001.webp`, update these fields:
  framePath: 'asset/',
  framePrefix: 'ezgif-frame-',
  frameExtension: 'jpg',
  totalFrames: 240,
  padLength: 3,
  startFrame: 1,

  // Number of frames to play automatically when tapping "Open Invitation"
  gateOpenEndFrame: 36,
  // Priority frames to decode before showing the intro gate
  initialPreloadCount: 25,

  // Audio Settings
  musicPath: 'assets/bg-music.mpeg',
  musicVolume: 0.45,

  // Event Details
  schoolName: 'Hadeeqa Indian English Medium School',
  eventName: 'Hues Fiesta',
  eventDate: '2027-02-02T16:00:00+05:30',
  eventDateDisplay: '02 February 2027',
  eventTime: '04:00 PM Onwards',
  venueName: 'Near Chillies Hyper Market | Theruvath',

  // Links & Contact
  mapUrl: 'https://maps.google.com/?q=Chillies+Hyper+Market+Theruvath',
  whatsappNumber: '919876543210',
  phoneNumber: '+919876543210',
};

/* ============================================================================
   DOM References & State
   ============================================================================ */
const canvas = document.getElementById('hero-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const preloaderEl = document.getElementById('preloader');
const preloaderBarEl = document.getElementById('preloader-bar');
const preloaderPercentEl = document.getElementById('preloader-percent');

const introGateEl = document.getElementById('intro-gate');
const enterBtn = document.getElementById('enter-btn');
const scrollIndicatorEl = document.getElementById('scroll-indicator');

const audioToggleBtn = document.getElementById('audio-toggle');
const audioLabelEl = document.getElementById('audio-label');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const frameCache = new Array(CONFIG.totalFrames);
const loadedFlags = new Array(CONFIG.totalFrames).fill(false);

let targetFrame = 0;
let currentFrame = 0;
let lastDrawnIndex = -1;
let forceRedraw = false;

let lenis = null;
let bgAudio = null;
let isAudioPlaying = false;
let audioAvailable = true;
let scrollTimelineInitialized = false;

/* ============================================================================
   Helpers
   ============================================================================ */
function getFrameUrl(zeroBasedIndex) {
  const frameNumber = CONFIG.startFrame + zeroBasedIndex;
  const padded = String(frameNumber).padStart(CONFIG.padLength, '0');
  return `${CONFIG.framePath}${CONFIG.framePrefix}${padded}.${CONFIG.frameExtension}`;
}

function bindConfigText() {
  const map = {
    schoolName: CONFIG.schoolName,
    eventName: CONFIG.eventName,
    eventDateDisplay: CONFIG.eventDateDisplay,
    eventTime: CONFIG.eventTime,
    venueName: CONFIG.venueName,
  };

  document.querySelectorAll('[data-bind]').forEach((el) => {
    const key = el.getAttribute('data-bind');
    if (map[key]) {
      el.textContent = map[key];
    }
  });
}

/* ============================================================================
   Canvas Sizing & Cover Drawing (Retina / 60fps Safe)
   ============================================================================ */
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  forceRedraw = true;
}

function findNearestLoadedFrame(targetIndex) {
  if (loadedFlags[targetIndex]) return frameCache[targetIndex];
  for (let offset = 1; offset < CONFIG.totalFrames; offset++) {
    const prev = targetIndex - offset;
    if (prev >= 0 && loadedFlags[prev]) return frameCache[prev];
    const next = targetIndex + offset;
    if (next < CONFIG.totalFrames && loadedFlags[next]) return frameCache[next];
  }
  return null;
}

function drawFrame(rawIndex) {
  const index = Math.max(0, Math.min(CONFIG.totalFrames - 1, Math.round(rawIndex)));
  const drawable = findNearestLoadedFrame(index);
  if (!drawable) return;

  const iw = drawable.naturalWidth || drawable.width;
  const ih = drawable.naturalHeight || drawable.height;
  if (!iw || !ih) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // object-fit: cover math
  const scale = Math.max(vw / iw, vh / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const offsetX = (vw - drawW) * 0.5;
  const offsetY = (vh - drawH) * 0.5;

  ctx.clearRect(0, 0, vw, vh);
  ctx.drawImage(drawable, offsetX, offsetY, drawW, drawH);
  lastDrawnIndex = index;
  forceRedraw = false;
}

/* ============================================================================
   Damped Frame Interpolation Loop (requestAnimationFrame)
   ============================================================================ */
function startRenderLoop() {
  const lerpFactor = prefersReducedMotion ? 1 : 0.1;

  function renderLoop() {
    currentFrame += (targetFrame - currentFrame) * lerpFactor;
    const rounded = Math.round(currentFrame);

    if (forceRedraw || rounded !== lastDrawnIndex) {
      drawFrame(rounded);
    }

    requestAnimationFrame(renderLoop);
  }

  requestAnimationFrame(renderLoop);
}

/* ============================================================================
   Pre-decoded Image Caching (img.decode + createImageBitmap)
   ============================================================================ */
async function loadAndDecodeFrame(index) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = getFrameUrl(index);

    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
        if (typeof createImageBitmap === 'function') {
          frameCache[index] = await createImageBitmap(img);
        } else {
          frameCache[index] = img;
        }
        loadedFlags[index] = true;
        resolve(true);
      } catch {
        frameCache[index] = img;
        loadedFlags[index] = true;
        resolve(true);
      }
    };

    img.onerror = () => resolve(false);
  });
}

async function preloadFrames() {
  document.body.classList.add('is-locked');

  const priorityCount = Math.min(CONFIG.initialPreloadCount, CONFIG.totalFrames);
  let loadedPriority = 0;

  const updatePreloaderUI = (count) => {
    const pct = Math.min(100, Math.round((count / priorityCount) * 100));
    preloaderBarEl.style.width = `${pct}%`;
    preloaderPercentEl.textContent = `${pct}%`;
  };

  // Decode first 25 frames before revealing the Intro Gate
  const priorityTasks = [];
  for (let i = 0; i < priorityCount; i++) {
    priorityTasks.push(
      loadAndDecodeFrame(i).then(() => {
        loadedPriority += 1;
        updatePreloaderUI(loadedPriority);
      })
    );
  }

  await Promise.all(priorityTasks);
  resizeCanvas();
  drawFrame(0);

  // Dismiss preloader smoothly
  preloaderEl.classList.add('is-done');

  // Continue decoding remaining frames in small non-blocking batches
  const batchSize = 5;
  for (let start = priorityCount; start < CONFIG.totalFrames; start += batchSize) {
    const batch = [];
    for (let i = start; i < Math.min(start + batchSize, CONFIG.totalFrames); i++) {
      batch.push(loadAndDecodeFrame(i));
    }
    await Promise.all(batch);
  }
}

/* ============================================================================
   Background Audio Control (Graceful Fallback if Missing)
   ============================================================================ */
function initAudio() {
  bgAudio = new Audio(CONFIG.musicPath);
  bgAudio.loop = true;
  bgAudio.volume = 0;
  bgAudio.preload = 'none';

  bgAudio.addEventListener('error', () => {
    audioAvailable = false;
    isAudioPlaying = false;
    audioToggleBtn.classList.remove('is-playing');
    audioToggleBtn.setAttribute('aria-pressed', 'false');
    audioLabelEl.textContent = 'No Audio';
  });
}

function fadeInAudio() {
  if (!bgAudio || !audioAvailable) return;

  const playPromise = bgAudio.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        isAudioPlaying = true;
        audioToggleBtn.classList.add('is-playing');
        audioToggleBtn.setAttribute('aria-pressed', 'true');
        audioLabelEl.textContent = 'Music On';

        if (window.gsap) {
          gsap.to(bgAudio, { volume: CONFIG.musicVolume, duration: 1.4, ease: 'power2.out' });
        } else {
          bgAudio.volume = CONFIG.musicVolume;
        }
      })
      .catch(() => {
        isAudioPlaying = false;
        audioToggleBtn.classList.remove('is-playing');
        audioToggleBtn.setAttribute('aria-pressed', 'false');
        audioLabelEl.textContent = 'Music Off';
      });
  }
}

function toggleAudio() {
  if (!bgAudio || !audioAvailable) return;

  if (isAudioPlaying) {
    bgAudio.pause();
    isAudioPlaying = false;
    audioToggleBtn.classList.remove('is-playing');
    audioToggleBtn.setAttribute('aria-pressed', 'false');
    audioLabelEl.textContent = 'Music Off';
  } else {
    fadeInAudio();
  }
}

/* ============================================================================
   Lenis Smooth Scroll + GSAP ScrollTrigger Sync
   ============================================================================ */
function initLenisAndGSAP() {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);

  if (typeof window.Lenis === 'function' && !prefersReducedMotion) {
    lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      syncTouch: true,
    });

    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
  }
}

function setupScrollAnimations() {
  if (scrollTimelineInitialized || !window.gsap || !window.ScrollTrigger) return;
  scrollTimelineInitialized = true;

  const startScrubFrame = Math.max(0, Math.min(CONFIG.gateOpenEndFrame - 1, CONFIG.totalFrames - 1));
  const endScrubFrame = CONFIG.totalFrames - 1;

  // Drive targetFrame from scroll progress (damped inside renderLoop)
  ScrollTrigger.create({
    trigger: '#scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      targetFrame = startScrubFrame + self.progress * (endScrubFrame - startScrubFrame);
      if (self.progress > 0.05) {
        scrollIndicatorEl.classList.add('is-hidden');
      } else {
        scrollIndicatorEl.classList.remove('is-hidden');
      }
    },
  });

  // GPU-friendly section transitions (strictly transform + opacity)
  const sectionsTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReducedMotion ? false : 0.4,
    },
  });

  // 1. Hero Section (0.02 -> 0.24)
  sectionsTl
    .fromTo(
      '#section-hero',
      { autoAlpha: 0, y: 24, force3D: true },
      { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out', force3D: true },
      0.02
    )
    .to('#section-hero', { autoAlpha: 0, y: -20, duration: 0.07, ease: 'power2.in', force3D: true }, 0.19)

  // 2. About Section (0.27 -> 0.52)
    .fromTo(
      '#section-about',
      { autoAlpha: 0, y: 24, force3D: true },
      { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out', force3D: true },
      0.27
    )
    .to('#section-about', { autoAlpha: 0, y: -20, duration: 0.07, ease: 'power2.in', force3D: true }, 0.46)

  // 3. Highlights Section (0.54 -> 0.77)
    .fromTo(
      '#section-highlights',
      { autoAlpha: 0, y: 24, force3D: true },
      { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out', force3D: true },
      0.54
    )
    .to('#section-highlights', { autoAlpha: 0, y: -20, duration: 0.07, ease: 'power2.in', force3D: true }, 0.72)

  // 4. Event Details & Stage Pause Section (0.80 -> 1.00)
    .fromTo(
      '#section-details',
      { autoAlpha: 0, y: 28, force3D: true },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out', force3D: true },
      0.80
    );
}

function handleEnterClick() {
  enterBtn.disabled = true;
  introGateEl.classList.add('is-dismissed');
  audioToggleBtn.classList.remove('is-hidden');

  fadeInAudio();

  const gateEndFrame = Math.max(0, Math.min(CONFIG.gateOpenEndFrame - 1, CONFIG.totalFrames - 1));
  targetFrame = gateEndFrame;

  const finishGateOpen = () => {
    document.body.classList.remove('is-locked');
    scrollIndicatorEl.classList.remove('is-hidden');
    if (lenis) lenis.start();
    setupScrollAnimations();
  };

  if (prefersReducedMotion) {
    currentFrame = gateEndFrame;
    forceRedraw = true;
    finishGateOpen();
    return;
  }

  // Let the damped interpolation loop smoothly animate the opening gate frames
  setTimeout(finishGateOpen, 1200);
}

/* ============================================================================
   Live Countdown Timer
   ============================================================================ */
function startCountdown() {
  const daysEl = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');

  const targetMs = new Date(CONFIG.eventDate).getTime();

  const tick = () => {
    const now = Date.now();
    const diff = Math.max(0, targetMs - now);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    daysEl.textContent = String(days).padStart(2, '0');
    hoursEl.textContent = String(hours).padStart(2, '0');
    minsEl.textContent = String(mins).padStart(2, '0');
    secsEl.textContent = String(secs).padStart(2, '0');
  };

  tick();
  setInterval(tick, 1000);
}

/* ============================================================================
   Action Buttons (Maps, Calendar .ics, WhatsApp, Share, Call)
   ============================================================================ */
function setupActions() {
  const directionsBtn = document.getElementById('btn-directions');
  const calendarBtn = document.getElementById('btn-calendar');
  const whatsappBtn = document.getElementById('btn-whatsapp');
  const shareBtn = document.getElementById('btn-share');
  const callBtn = document.getElementById('btn-call');

  directionsBtn.href = CONFIG.mapUrl;
  callBtn.href = `tel:${CONFIG.phoneNumber}`;

  const rsvpMessage = encodeURIComponent(
    `Hello! We are excited to attend ${CONFIG.eventName} (${CONFIG.schoolName}) on ${CONFIG.eventDateDisplay}.`
  );
  whatsappBtn.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${rsvpMessage}`;

  // Download .ics calendar file for February 2, 2027
  calendarBtn.addEventListener('click', () => {
    const startDate = new Date(CONFIG.eventDate);
    const endDate = new Date(startDate.getTime() + 4 * 60 * 60 * 1000);

    const formatICSDate = (d) =>
      d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Hadeeqa Indian English Medium School//Hues Fiesta//EN',
      'BEGIN:VEVENT',
      'UID:hues-fiesta-2027@hadeeqa.edu',
      `DTSTAMP:${formatICSDate(new Date())}`,
      `DTSTART:${formatICSDate(startDate)}`,
      `DTEND:${formatICSDate(endDate)}`,
      `SUMMARY:${CONFIG.eventName} — ${CONFIG.schoolName}`,
      `DESCRIPTION:Annual Meet & Celebration of Talents at ${CONFIG.venueName}.`,
      `LOCATION:${CONFIG.venueName}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hues-fiesta-2027.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });

  // Web Share API with WhatsApp fallback
  shareBtn.addEventListener('click', async () => {
    const shareTitle = `${CONFIG.eventName} — ${CONFIG.schoolName}`;
    const shareText = `You're invited to ${CONFIG.eventName} (Celebration of Talents) by ${CONFIG.schoolName} on ${CONFIG.eventDateDisplay} at ${CONFIG.venueName}!`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const fallbackUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
    window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
  });
}

/* ============================================================================
   Bootstrap
   ============================================================================ */
function init() {
  bindConfigText();
  initAudio();
  initLenisAndGSAP();
  startRenderLoop();
  startCountdown();
  setupActions();

  window.addEventListener('resize', resizeCanvas, { passive: true });
  enterBtn.addEventListener('click', handleEnterClick);
  audioToggleBtn.addEventListener('click', toggleAudio);

  preloadFrames();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
