import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { MASCOT_ROSTER, PLAYGROUND_STARS, type BotState, type MascotDefinition } from './mascot/mascotConfig.ts';
import { RobotToySvg } from './mascot/RobotToySvg.tsx';

interface LiveBot {
  def: MascotDefinition;
  x: number; // px relative to playground width
  y: number; // px from bottom of playground (0 = ground deck, positive = UP)
  vx: number;
  vy: number;
  targetX: number;
  facingRight: boolean;
  state: BotState;
  stateTimer: number; // seconds left in current state
  blinking: boolean;
  blinkTimer: number;
  perchLevel: 'ground' | 'brand' | 'platform';
  perchY: number;
  bumpCooldown: number;
  hovered: boolean;
  phraseIdx: number;
  showBubble: boolean;
  bubbleTimer: number;
}

interface BurstParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  dx: number;
  dy: number;
}

interface FloatingPlatform {
  id: string;
  xPct: number;
  yPx: number;
  wPx: number;
  color: string;
  glow: string;
}

const PLATFORMS: FloatingPlatform[] = [
  { id: 'p-left-low', xPct: 7, yPx: 52, wPx: 86, color: '#2563EB', glow: 'rgba(59,130,246,0.35)' },
  { id: 'p-left-high', xPct: 18, yPx: 108, wPx: 74, color: '#7C3AED', glow: 'rgba(139,92,246,0.35)' },
  { id: 'p-right-high', xPct: 76, yPx: 104, wPx: 80, color: '#EC4899', glow: 'rgba(236,72,153,0.35)' },
  { id: 'p-right-low', xPct: 86, yPx: 50, wPx: 84, color: '#06B6D4', glow: 'rgba(6,182,212,0.35)' },
];

const BRAND_LETTERS = ['V', 'A', 'S', 'H', 'I', 'V', ' ', 'D', 'I', 'G', 'I', 'T', 'A', 'L'];

function playToyTone(kind: 'jump' | 'bump' | 'wave', ctxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.13);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'bump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(784, now + 0.07);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }
  } catch {
    // Ignore restricted audio environments
  }
}

/**
 * Multi-character colorful 3D-style Android toy mascot playground spanning the
 * top hero branding area of Vashiv Digital.
 *
 * Robots walk across, climb onto, sit on, and jump between the actual VASHIV DIGITAL
 * letters, chase each other, playfully bump and react, dance, wave, and leap across
 * floating colorful platforms.
 */
export const MascotPlayground: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const botElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sparkSeqRef = useRef(0);

  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [renderTick, setRenderTick] = useState(0);
  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const [cursorStagePos, setCursorStagePos] = useState<{ x: number; y: number } | null>(null);
  const [bouncedLetterIdx, setBouncedLetterIdx] = useState<number | null>(null);

  const botsRef = useRef<LiveBot[]>([]);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const cursorRef = useRef(cursorStagePos);
  cursorRef.current = cursorStagePos;

  const getStageMetrics = useCallback(() => {
    const stage = stageRef.current;
    const brand = brandRef.current;
    const stageW = stage?.clientWidth || 1000;
    const stageH = stage?.clientHeight || 220;

    // Brand top surface expressed as px from stage BOTTOM (matching bot.y coordinate space)
    let brandLeft = stageW * 0.2;
    let brandRight = stageW * 0.8;
    let brandTopY = 82;
    if (stage && brand) {
      const sRect = stage.getBoundingClientRect();
      const bRect = brand.getBoundingClientRect();
      brandLeft = bRect.left - sRect.left;
      brandRight = bRect.right - sRect.left;
      // Top of letters measured upward from bottom edge of stage
      brandTopY = Math.max(54, Math.min(stageH - 64, sRect.bottom - bRect.top - 10));
    }

    return { stageW, stageH, brandLeft, brandRight, brandTopY };
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 6) => {
    const items: BurstParticle[] = Array.from({ length: count }, (_, idx) => {
      sparkSeqRef.current += 1;
      const angle = (Math.PI * 2 * idx) / count + Math.random() * 0.35;
      return {
        id: sparkSeqRef.current,
        x,
        y,
        color,
        dx: Math.cos(angle) * (20 + Math.random() * 14),
        dy: Math.sin(angle) * (16 + Math.random() * 12) + 8,
      };
    });
    setBursts((prev) => [...prev.slice(-18), ...items]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((p) => !items.some((i) => i.id === p.id)));
    }, 520);
  }, []);

  // Initialize 8 independent bots across ground, floating platforms, and VASHIV DIGITAL letters
  const initBots = useCallback(() => {
    const { stageW, brandLeft, brandRight, brandTopY } = getStageMetrics();
    const isMobile = stageW < 640;
    const brandSpan = Math.max(180, brandRight - brandLeft);

    const startConfigs: Array<{
      x: number;
      perchLevel: LiveBot['perchLevel'];
      perchY: number;
      state: BotState;
      facingRight: boolean;
      delay: number;
    }> = [
      // Emerald Green: sprints along ground and waves
      { x: stageW * 0.14, perchLevel: 'ground', perchY: 8, state: 'run', facingRight: true, delay: 2.2 },
      // Electric Blue: jumps between left platform and logo
      { x: stageW * 0.19, perchLevel: 'platform', perchY: 112, state: 'jump', facingRight: true, delay: 0.8 },
      // Bright Yellow: dances joyfully near left-center of ground
      { x: stageW * 0.33, perchLevel: 'ground', perchY: 8, state: 'dance', facingRight: true, delay: 2.8 },
      // Cherry Red: energetic chaser entering from right
      { x: stageW * 0.88, perchLevel: 'ground', perchY: 8, state: 'chase', facingRight: false, delay: 3.1 },
      // Purple: climbs and sits proudly atop VASHIV DIGITAL letters
      { x: brandLeft + brandSpan * 0.24, perchLevel: 'brand', perchY: brandTopY, state: 'sit', facingRight: true, delay: 2.6 },
      // Pink: cute greeter waving from the right letters
      { x: brandLeft + brandSpan * 0.72, perchLevel: 'brand', perchY: brandTopY, state: 'wave', facingRight: false, delay: 2.9 },
      // Orange: hops across right floating platform
      { x: stageW * 0.78, perchLevel: 'platform', perchY: 108, state: 'idle', facingRight: false, delay: 1.5 },
      // Cyan: runs across ground interacting with others
      { x: stageW * 0.56, perchLevel: 'ground', perchY: 8, state: 'walk', facingRight: false, delay: 2.4 },
    ];

    botsRef.current = MASCOT_ROSTER.map((def, idx) => {
      const cfg = startConfigs[idx];
      // On narrow mobile screens, keep 6–8 bots evenly scaled inside viewport
      const safeX = isMobile ? Math.max(26, Math.min(stageW - 26, (stageW / (MASCOT_ROSTER.length + 1)) * (idx + 1))) : cfg.x;
      return {
        def,
        x: safeX,
        y: cfg.perchY,
        vx: cfg.facingRight ? 58 * def.speedMultiplier : -58 * def.speedMultiplier,
        vy: 0,
        targetX: safeX,
        facingRight: cfg.facingRight,
        state: cfg.state,
        stateTimer: cfg.delay + idx * 0.25,
        blinking: false,
        blinkTimer: 1.5 + Math.random() * 3.5,
        perchLevel: cfg.perchLevel,
        perchY: cfg.perchY,
        bumpCooldown: 0,
        hovered: false,
        phraseIdx: 0,
        showBubble: idx === 4 || idx === 0,
        bubbleTimer: idx === 4 ? 3.8 : 2.6,
      };
    });
    setRenderTick((t) => t + 1);
  }, [getStageMetrics]);

  // Detect reduced motion preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Pause automatically when browser tab is inactive
  useEffect(() => {
    const handleVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Initialize bots after layout settles
  useEffect(() => {
    const timer = window.setTimeout(initBots, 60);
    const onResize = () => {
      const { stageW, brandTopY, brandLeft, brandRight } = getStageMetrics();
      botsRef.current.forEach((b) => {
        if (b.perchLevel === 'brand') {
          b.perchY = brandTopY;
          b.x = Math.max(brandLeft + 18, Math.min(brandRight - 18, b.x));
          b.y = brandTopY;
        } else {
          b.x = Math.max(24, Math.min(stageW - 24, b.x));
        }
      });
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [initBots, getStageMetrics]);

  // Core independent 60 FPS animation loop (updates DOM transforms directly for silky smoothness)
  useEffect(() => {
    if (paused || reducedMotion || !tabVisible) return;

    let rafId = 0;
    let lastTime = performance.now();

    const GRAVITY = -640;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { stageW, brandLeft, brandRight, brandTopY } = getStageMetrics();
      const bots = botsRef.current;
      let needsReactSync = false;

      for (let i = 0; i < bots.length; i += 1) {
        const b = bots[i];
        const prevState = b.state;
        const prevBlink = b.blinking;
        const prevBubble = b.showBubble;

        // Blinking timer
        b.blinkTimer -= dt;
        if (b.blinkTimer <= 0) {
          b.blinking = !b.blinking;
          b.blinkTimer = b.blinking ? 0.13 : 2.6 + Math.random() * 3.8;
        }

        if (b.bumpCooldown > 0) b.bumpCooldown -= dt;

        // Speech bubble decay
        if (b.showBubble && !b.hovered) {
          b.bubbleTimer -= dt;
          if (b.bubbleTimer <= 0) {
            b.showBubble = false;
          }
        }

        // Update state timer
        b.stateTimer -= dt;

        // Choose next independent action according to personality
        if (b.stateTimer <= 0 && b.y <= b.perchY + 1) {
          const roll = Math.random();
          const role = b.def.role;

          if (role === 'climber' || (roll < 0.24 && stageW >= 480)) {
            // Hop onto or stroll across the VASHIV DIGITAL letters!
            const targetBrandX = brandLeft + 22 + Math.random() * Math.max(80, brandRight - brandLeft - 44);
            b.perchLevel = 'brand';
            b.perchY = brandTopY;
            b.vy = 250 * b.def.jumpPower;
            b.vx = (targetBrandX - b.x) * 1.1;
            b.facingRight = b.vx >= 0;
            b.state = Math.random() < 0.45 ? 'sit' : 'jump';
            b.stateTimer = 1.6 + Math.random() * 2.2;
            const letterIdx = Math.floor(
              ((targetBrandX - brandLeft) / Math.max(1, brandRight - brandLeft)) * BRAND_LETTERS.length
            );
            setBouncedLetterIdx(Math.max(0, Math.min(BRAND_LETTERS.length - 1, letterIdx)));
            window.setTimeout(() => setBouncedLetterIdx(null), 260);
            if (Math.random() < 0.28) {
              b.phraseIdx = (b.phraseIdx + 1) % b.def.phrases.length;
              b.showBubble = true;
              b.bubbleTimer = 2.6;
            }
          } else if (role === 'leaper' && roll < 0.65 && stageW >= 640) {
            // Leap across floating side platforms
            const plat = PLATFORMS[Math.floor(Math.random() * PLATFORMS.length)];
            const platX = (plat.xPct / 100) * stageW;
            b.perchLevel = 'platform';
            b.perchY = plat.yPx + 4;
            b.vx = (platX - b.x) * 0.95;
            b.vy = 285 * b.def.jumpPower;
            b.facingRight = b.vx >= 0;
            b.state = 'jump';
            b.stateTimer = 1.8 + Math.random() * 1.6;
          } else if (role === 'dancer' && roll < 0.55) {
            b.state = 'dance';
            b.vx = 0;
            b.stateTimer = 2.0 + Math.random() * 1.8;
          } else if (role === 'greeter' && roll < 0.5) {
            b.state = 'wave';
            b.vx = 0;
            b.showBubble = Math.random() < 0.6;
            b.bubbleTimer = 2.4;
            b.phraseIdx = (b.phraseIdx + 1) % b.def.phrases.length;
            b.stateTimer = 1.9 + Math.random() * 1.3;
          } else if (role === 'jumper' && roll < 0.65) {
            b.vy = 290 * b.def.jumpPower;
            b.vx = (Math.random() > 0.5 ? 1 : -1) * (55 + Math.random() * 55);
            b.facingRight = b.vx >= 0;
            b.state = 'jump';
            b.stateTimer = 1.1;
          } else if (role === 'chaser') {
            // Chase another random bot across the stage!
            const target = bots[(i + 1 + Math.floor(Math.random() * (bots.length - 1))) % bots.length];
            const dir = target.x >= b.x ? 1 : -1;
            b.perchLevel = target.perchLevel === 'brand' && Math.random() < 0.5 ? 'brand' : 'ground';
            b.perchY = b.perchLevel === 'brand' ? brandTopY : 8;
            b.vx = dir * (96 * b.def.speedMultiplier);
            b.facingRight = dir > 0;
            b.state = 'chase';
            b.stateTimer = 1.8 + Math.random() * 1.4;
          } else if (roll < 0.36 && b.perchLevel === 'brand') {
            // Sit happily atop VASHIV DIGITAL
            b.state = 'sit';
            b.vx = 0;
            b.stateTimer = 2.2 + Math.random() * 2.0;
          } else if (roll < 0.52) {
            // Friendly wave
            b.state = 'wave';
            b.vx = 0;
            b.stateTimer = 1.5 + Math.random() * 1.2;
          } else if (roll < 0.78) {
            // Run left or right (sometimes entering/exiting slightly off edges)
            b.perchLevel = 'ground';
            b.perchY = 8;
            const dir = b.x < 90 ? 1 : b.x > stageW - 90 ? -1 : Math.random() > 0.5 ? 1 : -1;
            b.vx = dir * (62 + Math.random() * 48) * b.def.speedMultiplier;
            b.facingRight = dir > 0;
            b.state = Math.random() < 0.5 ? 'run' : 'walk';
            b.stateTimer = 1.8 + Math.random() * 2.4;
          } else {
            // Hop down/up randomly
            b.vy = 240 * b.def.jumpPower;
            b.state = 'jump';
            b.stateTimer = 0.9;
          }
        }

        // Apply horizontal & vertical physics
        if (!b.hovered) {
          b.x += b.vx * dt;
        }

        if (b.y > b.perchY || b.vy > 0) {
          b.vy += GRAVITY * dt;
          b.y += b.vy * dt;
          if (b.y <= b.perchY) {
            b.y = b.perchY;
            const landedHard = b.vy < -150;
            b.vy = 0;
            if (landedHard) {
              b.state = 'land';
              b.stateTimer = 0.22;
              if (b.perchLevel === 'brand') {
                spawnBurst(b.x, b.y + 4, b.def.colors.accent, 4);
              }
            } else if (b.state === 'jump' || b.state === 'react') {
              b.state = Math.abs(b.vx) > 15 ? 'walk' : 'idle';
            }
          }
        }

        // Keep bots within playground horizontal bounds with playful wrap / bounce
        if (b.perchLevel === 'brand') {
          if (b.x < brandLeft + 18) {
            b.x = brandLeft + 18;
            b.vx = Math.abs(b.vx);
            b.facingRight = true;
          } else if (b.x > brandRight - 18) {
            b.x = brandRight - 18;
            b.vx = -Math.abs(b.vx);
            b.facingRight = false;
          }
        } else {
          // Wrap edge runner characters seamlessly for lively "enter & exit" effect
          if (b.x < -34) {
            b.x = stageW + 26;
            b.facingRight = false;
          } else if (b.x > stageW + 34) {
            b.x = -26;
            b.facingRight = true;
          }
        }

        // Pairwise playful bump detection!
        for (let j = i + 1; j < bots.length; j += 1) {
          const other = bots[j];
          if (
            b.bumpCooldown <= 0 &&
            other.bumpCooldown <= 0 &&
            Math.abs(b.x - other.x) < 34 &&
            Math.abs(b.y - other.y) < 28 &&
            Math.abs(b.vx - other.vx) > 25
          ) {
            b.bumpCooldown = 2.6;
            other.bumpCooldown = 2.6;
            b.state = 'bump';
            other.state = 'bump';
            b.stateTimer = 0.55;
            other.stateTimer = 0.55;
            const push = b.x < other.x ? -1 : 1;
            b.vx = push * 58;
            other.vx = -push * 58;
            b.vy = 140;
            other.vy = 140;
            b.facingRight = push > 0;
            other.facingRight = push < 0;
            spawnBurst((b.x + other.x) / 2, b.y + 26, '#FDE047', 6);
            if (soundRef.current) playToyTone('bump', audioCtxRef);
            needsReactSync = true;
          }
        }

        // Direct GPU transform update for 60 FPS without heavy React re-renders
        const el = botElsRef.current[b.def.id];
        if (el) {
          el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${(-b.y).toFixed(1)}px, 0) translateX(-50%)`;
          el.style.zIndex = b.hovered ? '35' : b.perchLevel === 'brand' ? '28' : String(14 + Math.round(b.y / 30));
          const flipEl = el.firstElementChild as HTMLElement | null;
          if (flipEl && flipEl.dataset.botInner === 'true') {
            flipEl.style.transform = `scaleX(${b.facingRight ? 1 : -1}) scale(${b.def.scale})`;
          }
        }

        if (prevState !== b.state || prevBlink !== b.blinking || prevBubble !== b.showBubble) {
          needsReactSync = true;
        }
      }

      if (needsReactSync) {
        setRenderTick((t) => t + 1);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, reducedMotion, tabVisible, getStageMetrics, spawnBurst]);

  const handleBotClick = (botId: string) => {
    const b = botsRef.current.find((item) => item.def.id === botId);
    if (!b) return;
    b.state = 'react';
    b.stateTimer = 1.2;
    b.vy = 265;
    b.phraseIdx = (b.phraseIdx + 1) % b.def.phrases.length;
    b.showBubble = true;
    b.bubbleTimer = 2.6;
    spawnBurst(b.x, b.y + 34, b.def.colors.accent, 8);
    if (soundRef.current) {
      playToyTone(Math.random() < 0.5 ? 'jump' : 'wave', audioCtxRef);
    }
    setRenderTick((t) => t + 1);
  };

  const handleBotHover = (botId: string, entering: boolean) => {
    const b = botsRef.current.find((item) => item.def.id === botId);
    if (!b) return;
    b.hovered = entering;
    if (entering) {
      b.showBubble = true;
      b.bubbleTimer = 2.0;
      if (b.state !== 'bump' && b.state !== 'jump') {
        b.state = 'wave';
        b.stateTimer = 1.1;
      }
    }
    setRenderTick((t) => t + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    setCursorStagePos({
      x: e.clientX - rect.left,
      y: rect.bottom - e.clientY,
    });
  };

  // Trigger a tiny playful read when rendering
  void renderTick;

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setCursorStagePos(null)}
      aria-label="Vashiv Digital colorful Android mascot playground"
      className="relative w-full overflow-hidden border-b border-white/[0.06] bg-gradient-to-b from-[#08192E] via-[#071526] to-[#071426]"
    >
      {/* Atmospheric colorful soft ambient light pools */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[10%] top-4 h-36 w-56 rounded-full bg-emerald-500/12 blur-3xl" />
        <div className="absolute left-[38%] top-0 h-32 w-64 rounded-full bg-blue-500/12 blur-3xl" />
        <div className="absolute right-[18%] top-6 h-36 w-56 rounded-full bg-purple-500/12 blur-3xl" />
        <div className="absolute right-[4%] bottom-4 h-28 w-44 rounded-full bg-pink-500/10 blur-3xl" />
      </div>

      {/* Main playground arena height — airy, prominent, never covers navbar or main CTAs */}
      <div className="relative mx-auto h-[215px] sm:h-[238px] lg:h-[250px] max-w-[1440px]">
        {/* Twinkling colorful floating stars */}
        {PLAYGROUND_STARS.map((star) => (
          <svg
            key={star.id}
            viewBox="0 0 24 24"
            aria-hidden="true"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              animationDelay: star.delay,
            }}
            className={`pointer-events-none absolute opacity-75 ${
              !paused && !reducedMotion && tabVisible ? 'playground-star-float' : ''
            }`}
          >
            <path
              d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
              fill={star.color}
            />
          </svg>
        ))}

        {/* Bouncing playful mini digital orbs */}
        <span
          aria-hidden="true"
          className={`pointer-events-none hidden sm:block absolute left-[28%] bottom-[24px] h-3.5 w-3.5 rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 shadow-[0_0_12px_rgba(250,204,21,0.5)] ${
            !paused && !reducedMotion && tabVisible ? 'playground-orb-bounce' : ''
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none hidden sm:block absolute right-[29%] bottom-[28px] h-3 w-3 rotate-45 rounded-[3px] bg-gradient-to-br from-cyan-300 to-blue-500 shadow-[0_0_12px_rgba(34,211,238,0.5)] ${
            !paused && !reducedMotion && tabVisible ? 'playground-orb-bounce-delay' : ''
          }`}
        />

        {/* Floating colorful stepping platforms (desktop/tablet) */}
        {PLATFORMS.map((plat) => (
          <div
            key={plat.id}
            aria-hidden="true"
            style={{
              left: `${plat.xPct}%`,
              bottom: `${plat.yPx}px`,
              width: `${plat.wPx}px`,
              borderColor: `${plat.color}88`,
              boxShadow: `0 6px 20px ${plat.glow}`,
            }}
            className={`pointer-events-none hidden md:block absolute -translate-x-1/2 h-[11px] rounded-full border bg-[#0D1E33]/90 ${
              !paused && !reducedMotion && tabVisible ? 'playground-platform-hover' : ''
            }`}
          >
            <span
              className="absolute inset-x-2 top-[1px] h-[2px] rounded-full opacity-90"
              style={{ backgroundColor: plat.color }}
            />
          </div>
        ))}

        {/* Centerpiece VASHIV DIGITAL wordmark — robots climb, sit, and jump on top of these letters! */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[62px] sm:bottom-[68px] flex justify-center px-4">
          <div
            ref={brandRef}
            className="inline-flex items-baseline justify-center select-none"
            aria-hidden="true"
          >
            {BRAND_LETTERS.map((char, idx) =>
              char === ' ' ? (
                <span key={`sp-${idx}`} className="w-3 sm:w-5" />
              ) : (
                <span
                  key={`ch-${idx}`}
                  className={`font-display text-[clamp(1.65rem,4.4vw,3.35rem)] font-bold tracking-[0.06em] transition-transform duration-200 ${
                    idx < 6
                      ? 'text-white drop-shadow-[0_6px_18px_rgba(16,185,129,0.28)]'
                      : 'text-emerald-400 drop-shadow-[0_6px_18px_rgba(16,185,129,0.35)]'
                  } ${bouncedLetterIdx === idx ? 'translate-y-1.5 scale-y-90' : ''}`}
                >
                  {char}
                </span>
              )
            )}
          </div>
        </div>

        {/* Continuous ground runway deck */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[10px] border-t border-emerald-400/25 bg-gradient-to-r from-[#0B1E36] via-[#122F44] to-[#0B1E36]"
        >
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-[linear-gradient(90deg,rgba(16,185,129,0.45),rgba(34,211,238,0.6),rgba(167,139,250,0.55),rgba(244,114,182,0.5),rgba(251,146,60,0.45))]" />
        </div>

        {/* Playful burst particles */}
        {bursts.map((p) => (
          <span
            key={p.id}
            aria-hidden="true"
            className="pointer-events-none absolute z-30 h-2 w-2 rounded-full mascot-spark"
            style={
              {
                left: `${p.x}px`,
                bottom: `${p.y}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
                '--spark-x': `${p.dx}px`,
                '--spark-y': `${p.dy}px`,
              } as React.CSSProperties
            }
          />
        ))}

        {/* The 8 colorful animated Android-inspired toy robots */}
        {botsRef.current.map((b) => {
          const cursor = cursorRef.current;
          let eyeX = 0;
          let eyeY = 0;
          if (cursor && !reducedMotion) {
            eyeX = Math.max(-2.6, Math.min(2.6, (cursor.x - b.x) / 90)) * (b.facingRight ? 1 : -1);
            eyeY = Math.max(-2, Math.min(2, (b.y + 32 - cursor.y) / 70));
          }

          return (
            <button
              key={b.def.id}
              ref={(el) => {
                botElsRef.current[b.def.id] = el;
              }}
              type="button"
              onClick={() => handleBotClick(b.def.id)}
              onMouseEnter={() => handleBotHover(b.def.id, true)}
              onMouseLeave={() => handleBotHover(b.def.id, false)}
              aria-label={`${b.def.name} (${b.def.personality}) — click to interact`}
              title={`${b.def.name} · ${b.def.personality}`}
              style={{
                left: 0,
                bottom: 0,
                transform: `translate3d(${b.x.toFixed(1)}px, ${(-b.y).toFixed(1)}px, 0) translateX(-50%)`,
                zIndex: b.hovered ? 35 : b.perchLevel === 'brand' ? 28 : 16,
              }}
              className="group absolute h-[52px] w-[48px] sm:h-[62px] sm:w-[58px] cursor-pointer bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 rounded-2xl will-change-transform"
            >
              {/* Inner flip container */}
              <div
                data-bot-inner="true"
                style={{
                  transform: `scaleX(${b.facingRight ? 1 : -1}) scale(${b.def.scale})`,
                }}
                className="h-full w-full transition-transform duration-150 group-hover:brightness-110"
              >
                <RobotToySvg
                  bot={b.def}
                  state={b.state}
                  blinking={b.blinking}
                  eyeOffset={{ x: eyeX, y: eyeY }}
                  reducedMotion={reducedMotion || paused}
                />
              </div>

              {/* Subtle speed motion trail when dashing or chasing */}
              {!paused && !reducedMotion && (b.state === 'run' || b.state === 'chase') && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-75 ${
                    b.facingRight ? '-left-4 items-end' : '-right-4 items-start'
                  }`}
                >
                  <span
                    className="h-[2px] w-3.5 rounded-full"
                    style={{ backgroundColor: b.def.colors.accent }}
                  />
                  <span
                    className="h-[2px] w-2.5 rounded-full opacity-75"
                    style={{ backgroundColor: b.def.colors.highlight }}
                  />
                </span>
              )}

              {/* Tiny ground/perch contact shadow */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 h-1.5 w-8 rounded-full bg-black/55 blur-[2px]"
              />

              {/* Playful compact speech bubble */}
              {b.showBubble && (
                <div
                  role="status"
                  className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border bg-[#0D1B2A]/95 px-2.5 py-1 text-[10.5px] font-medium text-white shadow-xl backdrop-blur-sm"
                  style={{ borderColor: `${b.def.colors.accent}66` }}
                >
                  {b.def.phrases[b.phraseIdx]}
                </div>
              )}
            </button>
          );
        })}

        {/* Quiet, non-intrusive Play / Pause and Sound controls */}
        <div className="absolute right-3 top-2.5 z-40 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={paused ? 'Play mascot animation' : 'Pause mascot animation'}
            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#071426]/80 px-2.5 py-1 text-[11px] font-medium text-[#A7B3C5] backdrop-blur-sm transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3 text-emerald-400" /> : <Pause className="h-3 w-3 text-emerald-400" />}
            <span>{paused ? 'Play' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playToyTone('wave', audioCtxRef);
            }}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex items-center justify-center rounded-md border border-white/10 bg-[#071426]/80 p-1.5 text-[#A7B3C5] backdrop-blur-sm transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
};
