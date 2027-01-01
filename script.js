/**
 * ============================================================================
 * CONFIG — Edit all invitation, video, audio, and contact settings here
 * ============================================================================
 */
const CONFIG = {
  // Media Paths
  videoPath: 'assets/invitation.mp4',
  musicPath: 'assets/bg-music.mpeg', // Update to 'assets/bg-music.mp3' if using an MP3
  posterPath: 'asset/ezgif-frame-001.jpg',
  musicVolume: 0.45,

  // Event Details
  schoolName: 'Hadeeqa Indian English Medium School',
  eventName: 'Hues Fiesta',
  eventDate: '2027-02-02T09:00:00+05:30',
  eventDateDisplay: '02 February 2027',
  eventTime: '09:00 AM Onwards',
  venueName: 'Near Chillies Hyper Market | Theruvath',

  // Links & Contact
  mapUrl: 'https://maps.google.com/?q=Chillies+Hyper+Market+Theruvath',
  whatsappNumber: '919876543210',
  phoneNumber: '+919876543210',
};

/* ============================================================================
   DOM References & State
   ============================================================================ */
const preloaderEl = document.getElementById('preloader');
const preloaderBarEl = document.getElementById('preloader-bar');
const preloaderPercentEl = document.getElementById('preloader-percent');

const videoStageEl = document.getElementById('video-stage');
const bgVideo = document.getElementById('bg-video');
const tapFeedbackEl = document.getElementById('tap-feedback');
const tapFeedbackIconEl = document.getElementById('tap-feedback-icon');

const bgAudio = document.getElementById('bg-audio');
const audioToggleBtn = document.getElementById('audio-toggle');
const audioLabelEl = document.getElementById('audio-label');

const introGateEl = document.getElementById('intro-gate');
const enterBtn = document.getElementById('enter-btn');
const scrollIndicatorEl = document.getElementById('scroll-indicator');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile =
  window.matchMedia('(max-width: 768px)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;

// Playback & Scroll Mode: 'idle' | 'auto' | 'paused' | 'manual' | 'ended'
let mode = 'idle';
let videoDuration = 0;
let targetVideoTime = 0;
let currentVideoTime = 0;
let tapFeedbackTimer = null;

let lenis = null;
let isAudioPlaying = false;
let audioAvailable = true;
let scrollTimelineInitialized = false;

const ICON_PAUSE =
  '<rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" />';
const ICON_PLAY = '<polygon points="6,4 20,12 6,20" />';

/* ============================================================================
   Helpers
   ============================================================================ */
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

function getMaxScroll() {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function showTapFeedback(isPaused) {
  tapFeedbackIconEl.innerHTML = isPaused ? ICON_PAUSE : ICON_PLAY;
  tapFeedbackEl.classList.add('is-visible');
  clearTimeout(tapFeedbackTimer);
  tapFeedbackTimer = setTimeout(() => {
    tapFeedbackEl.classList.remove('is-visible');
  }, 650);
}

/* ============================================================================
   Video Setup & Preloader
   ============================================================================ */
function initVideo() {
  if (CONFIG.posterPath) {
    bgVideo.poster = CONFIG.posterPath;
  }
  bgVideo.src = CONFIG.videoPath;
  bgVideo.muted = true;
  bgVideo.playsInline = true;
  bgVideo.preload = 'auto';

  document.body.classList.add('is-locked');

  let dismissed = false;
  const dismissPreloader = () => {
    if (dismissed) return;
    dismissed = true;
    preloaderBarEl.style.width = '100%';
    preloaderPercentEl.textContent = 'Ready';
    preloaderEl.classList.add('is-done');
  };

  bgVideo.addEventListener('loadedmetadata', () => {
    videoDuration = bgVideo.duration || 0;
    preloaderBarEl.style.width = '75%';
  });

  bgVideo.addEventListener('canplay', dismissPreloader, { once: true });
  bgVideo.addEventListener('loadeddata', dismissPreloader, { once: true });
  bgVideo.addEventListener('error', dismissPreloader, { once: true });

  // Safety timeout so slow connections never stall on preloader
  setTimeout(dismissPreloader, 2500);

  // When video finishes, freeze on final stage frame & lock scroll at Save the Date
  bgVideo.addEventListener('ended', () => {
    if (mode !== 'auto') return;
    mode = 'ended';
    bgVideo.pause();
    const maxScroll = getMaxScroll();
    window.scrollTo(0, maxScroll);
    if (window.ScrollTrigger) {
      ScrollTrigger.update();
    }
  });
}

/* ============================================================================
   Single RAF Loop: Auto-Scroll Sync + Manual Damped Video Scrubbing
   ============================================================================ */
function startSyncLoop() {
  const lerpFactor = prefersReducedMotion ? 1 : 0.14;

  function rafLoop() {
    if (videoDuration > 0) {
      if (mode === 'auto') {
        const progress = Math.max(0, Math.min(1, bgVideo.currentTime / videoDuration));
        const maxScroll = getMaxScroll();
        window.scrollTo(0, progress * maxScroll);
        currentVideoTime = bgVideo.currentTime;
        targetVideoTime = bgVideo.currentTime;
        if (window.ScrollTrigger) {
          ScrollTrigger.update();
        }
      } else if (mode === 'manual') {
        currentVideoTime += (targetVideoTime - currentVideoTime) * lerpFactor;
        if (Math.abs(bgVideo.currentTime - currentVideoTime) > 0.04) {
          bgVideo.currentTime = currentVideoTime;
        }
      }
    }

    requestAnimationFrame(rafLoop);
  }

  requestAnimationFrame(rafLoop);
}

/* ============================================================================
   Tap Video Background (Pause/Resume Video & Auto-Scroll; Music Continues)
   ============================================================================ */
function handleStageTap() {
  if (!introGateEl.classList.contains('is-dismissed')) return;

  if (mode === 'auto') {
    mode = 'paused';
    bgVideo.pause();
    showTapFeedback(true);
    return;
  }

  // Resume auto-play + auto-scroll from current position (or restart if ended)
  if (mode === 'ended' || (videoDuration > 0 && bgVideo.currentTime >= videoDuration - 0.05)) {
    bgVideo.currentTime = 0;
    window.scrollTo(0, 0);
  } else if (mode === 'manual' && videoDuration > 0) {
    const maxScroll = getMaxScroll();
    const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    bgVideo.currentTime = Math.max(0, Math.min(videoDuration, progress * videoDuration));
  }

  mode = 'auto';
  if (lenis) lenis.stop();
  bgVideo.play().catch(() => {});
  showTapFeedback(false);
}

function setupInteractionHandlers() {
  // Tap empty background / video stage to pause or resume video + auto-scroll
  videoStageEl.addEventListener('click', handleStageTap);

  videoStageEl.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (!introGateEl.classList.contains('is-dismissed')) return;
      e.preventDefault();
      handleStageTap();
    }
  });

  // Prevent taps on cards, buttons, and links from toggling video play/pause
  document.querySelectorAll('.story-card, .details-card, a, button').forEach((el) => {
    if (el === enterBtn || el === audioToggleBtn) return;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  // Cancel auto-scroll immediately when the user manually swipes or wheels
  const cancelAutoScrollForManual = (e) => {
    if (!introGateEl.classList.contains('is-dismissed')) return;
    if (e.target && e.target.closest && e.target.closest('#audio-toggle')) return;

    if (mode === 'auto') {
      mode = 'manual';
      bgVideo.pause();
      currentVideoTime = bgVideo.currentTime;
      targetVideoTime = bgVideo.currentTime;
      if (lenis) lenis.start();
    } else if (mode === 'paused' || mode === 'ended') {
      mode = 'manual';
      if (lenis) lenis.start();
    }
  };

  window.addEventListener('wheel', cancelAutoScrollForManual, { passive: true });
  window.addEventListener('touchmove', cancelAutoScrollForManual, { passive: true });
}

/* ============================================================================
   Independent Background Audio Control (<audio> Element)
   ============================================================================ */
function initAudio() {
  bgAudio.src = CONFIG.musicPath;
  bgAudio.loop = true;
  bgAudio.volume = 0;

  bgAudio.addEventListener('error', () => {
    audioAvailable = false;
    isAudioPlaying = false;
    audioToggleBtn.classList.remove('is-playing');
    audioToggleBtn.setAttribute('aria-pressed', 'false');
    audioLabelEl.textContent = 'No Audio';
  });
}

function fadeInAudio() {
  if (!audioAvailable) return;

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

function toggleAudio(e) {
  if (e) e.stopPropagation();
  if (!audioAvailable) return;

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
   Lenis (Desktop Manual Scroll Only) + GSAP ScrollTrigger
   ============================================================================ */
function initLenisAndGSAP() {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);

  if (!isMobile && typeof window.Lenis === 'function' && !prefersReducedMotion) {
    lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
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

  let indicatorHidden = false;

  ScrollTrigger.create({
    trigger: '#scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      if (mode === 'manual' && videoDuration > 0) {
        targetVideoTime = self.progress * videoDuration;
      }

      const shouldHide = self.progress > 0.05;
      if (shouldHide !== indicatorHidden) {
        indicatorHidden = shouldHide;
        scrollIndicatorEl.classList.toggle('is-hidden', shouldHide);
      }
    },
  });

  // GPU-only section transitions (strictly transform + opacity)
  const sectionsTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReducedMotion ? false : 0.35,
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

function handleEnterClick(e) {
  if (e) e.stopPropagation();
  enterBtn.disabled = true;
  introGateEl.classList.add('is-dismissed');
  audioToggleBtn.classList.remove('is-hidden');
  scrollIndicatorEl.classList.remove('is-hidden');

  document.body.classList.remove('is-locked');
  setupScrollAnimations();

  // Unlock and play independent background music
  fadeInAudio();

  // Start video playback + synchronized auto-scroll together
  bgVideo.currentTime = 0;
  window.scrollTo(0, 0);
  mode = prefersReducedMotion ? 'manual' : 'auto';

  if (mode === 'auto') {
    bgVideo.play().catch(() => {
      mode = 'manual';
      if (lenis) lenis.start();
    });
  } else if (lenis) {
    lenis.start();
  }
}

/* ============================================================================
   Live Countdown Timer (Diffed DOM Writes)
   ============================================================================ */
function startCountdown() {
  const daysEl = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');

  const targetMs = new Date(CONFIG.eventDate).getTime();
  let prev = { d: '', h: '', m: '', s: '' };

  const tick = () => {
    const diff = Math.max(0, targetMs - Date.now());

    const d = String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0');
    const h = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
    const m = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
    const s = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');

    if (d !== prev.d) { daysEl.textContent = d; prev.d = d; }
    if (h !== prev.h) { hoursEl.textContent = h; prev.h = h; }
    if (m !== prev.m) { minsEl.textContent = m; prev.m = m; }
    if (s !== prev.s) { secsEl.textContent = s; prev.s = s; }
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

  // Download .ics calendar file for February 2, 2027 (09:00 AM IST)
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
  initVideo();
  initAudio();
  initLenisAndGSAP();
  startSyncLoop();
  setupInteractionHandlers();
  startCountdown();
  setupActions();

  enterBtn.addEventListener('click', handleEnterClick);
  audioToggleBtn.addEventListener('click', toggleAudio);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
