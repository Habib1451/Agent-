import type { BackdropTemplate, ShortsPlan, ShortsScene } from '../types/shorts';

const VIDEO_WIDTH = 720;
const VIDEO_HEIGHT = 1280;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ব্যাকগ্রাউন্ড ছবি লোড করা যায়নি।'));
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  img: HTMLImageElement | null,
  backdrop: BackdropTemplate,
  scene: ShortsScene,
  sceneProgress: number,
  totalProgress: number,
  sceneIndex: number,
  totalScenes: number,
  channelLabel: string,
  audioLevel: number
) {
  ctx.clearRect(0, 0, width, height);

  // 1. Background image with smooth Ken Burns camera motion
  ctx.fillStyle = '#0D0F14';
  ctx.fillRect(0, 0, width, height);

  if (img) {
    const baseScale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    let zoom = 1.06;
    let offsetX = 0;
    let offsetY = 0;

    if (scene.motion === 'zoom_in') {
      zoom = 1.02 + sceneProgress * 0.1;
    } else if (scene.motion === 'zoom_out') {
      zoom = 1.12 - sceneProgress * 0.09;
    } else if (scene.motion === 'pan_up') {
      zoom = 1.1;
      offsetY = (0.5 - sceneProgress) * 44;
    } else {
      zoom = 1.1;
      offsetX = (0.5 - sceneProgress) * 38;
    }

    const drawW = img.naturalWidth * baseScale * zoom;
    const drawH = img.naturalHeight * baseScale * zoom;
    const drawX = (width - drawW) / 2 + offsetX;
    const drawY = (height - drawH) / 2 + offsetY;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  // 2. Measured dark contrast scrim for crisp subtitle legibility
  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
  scrim.addColorStop(0.35, 'rgba(8, 10, 14, 0.36)');
  scrim.addColorStop(0.7, 'rgba(8, 10, 14, 0.68)');
  scrim.addColorStop(1, 'rgba(8, 10, 14, 0.92)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // 3. Subtle top segmented progress track
  const padX = Math.round(width * 0.08);
  const topY = Math.round(height * 0.055);
  const segGap = 8;
  const trackW = width - padX * 2;
  const segW = (trackW - segGap * (totalScenes - 1)) / totalScenes;

  for (let i = 0; i < totalScenes; i++) {
    const sx = padX + i * (segW + segGap);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRectPath(ctx, sx, topY, segW, 5, 3);
    ctx.fill();

    let fillFrac = 0;
    if (i < sceneIndex) fillFrac = 1;
    else if (i === sceneIndex) fillFrac = Math.min(1, Math.max(0, sceneProgress));

    if (fillFrac > 0) {
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, sx, topY, segW * fillFrac, 5, 3);
      ctx.fill();
    }
  }

  // 4. Clean top channel label
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = `600 ${Math.round(width * 0.032)}px "Plus Jakarta Sans", "Hind Siliguri", sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(channelLabel || 'ShortsPilot AI', padX, topY + 26);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = `500 ${Math.round(width * 0.028)}px "JetBrains Mono", monospace`;
  ctx.fillText(`${String(sceneIndex + 1).padStart(2, '0')} / ${String(totalScenes).padStart(2, '0')}`, width - padX, topY + 28);

  // 5. Scene entrance motion (first 12% of scene fades/lifts subtly)
  const enter = Math.min(1, sceneProgress / 0.14);
  const eased = 1 - Math.pow(1 - enter, 3);
  const liftY = (1 - eased) * 28;

  ctx.save();
  ctx.globalAlpha = eased;
  ctx.textAlign = 'left';

  // Scene label kicker
  const contentWidth = width - padX * 2;
  const centerAnchorY = Math.round(height * 0.48) + liftY;

  ctx.fillStyle = backdrop.accentColor;
  ctx.fillRect(padX, centerAnchorY - 62, 42, 4);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `600 ${Math.round(width * 0.034)}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(scene.label, padX, centerAnchorY - 46);

  // Bold vertical headline
  const headlineSize = Math.round(width * 0.078);
  ctx.font = `700 ${headlineSize}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  const headlineLines = wrapTextLines(ctx, scene.headline, contentWidth, 3);
  const headlineLineH = headlineSize * 1.24;

  let yCursor = centerAnchorY;
  for (const line of headlineLines) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.fillText(line, padX, yCursor);
    yCursor += headlineLineH;
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Subtitle caption card
  const captionSize = Math.round(width * 0.044);
  ctx.font = `500 ${captionSize}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
  const captionLines = wrapTextLines(ctx, scene.caption, contentWidth - 44, 3);
  const captionLineH = captionSize * 1.38;
  const boxTop = Math.max(yCursor + 24, height * 0.72);
  const boxH = captionLines.length * captionLineH + 36;

  ctx.fillStyle = 'rgba(17, 19, 24, 0.72)';
  roundRectPath(ctx, padX, boxTop, contentWidth, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F4F4F5';
  let capY = boxTop + 20;
  for (const line of captionLines) {
    ctx.fillText(line, padX + 22, capY);
    capY += captionLineH;
  }

  ctx.restore();

  // 6. Subtle audio waveform visualizer bars along bottom
  const barCount = 18;
  const barW = 6;
  const barGap = 10;
  const totalBarsW = barCount * barW + (barCount - 1) * barGap;
  const barsStartX = (width - totalBarsW) / 2;
  const barsBaseY = height - Math.round(height * 0.065);

  for (let i = 0; i < barCount; i++) {
    const wave = Math.sin(totalProgress * Math.PI * 16 + i * 0.7) * 0.5 + 0.5;
    const h = 6 + (audioLevel * 28 + 6) * (0.25 + wave * 0.75);
    ctx.fillStyle = i % 3 === 0 ? backdrop.accentColor : 'rgba(255,255,255,0.6)';
    roundRectPath(ctx, barsStartX + i * (barW + barGap), barsBaseY - h / 2, barW, h, 3);
    ctx.fill();
  }
}

export interface RenderShortVideoOptions {
  plan: ShortsPlan;
  backdrop: BackdropTemplate;
  customImageUrl?: string | null;
  audioBase64?: string | null;
  audioMimeType?: string;
  channelLabel?: string;
  onProgress?: (percent: number) => void;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return '';
}

export async function renderShortVideo(options: RenderShortVideoOptions): Promise<{
  blob: Blob;
  url: string;
  durationSec: number;
  mimeType: string;
}> {
  const { plan, backdrop, customImageUrl, audioBase64, channelLabel = 'ShortsPilot AI', onProgress } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('আপনার ব্রাউজার সরাসরি ভিডিও রেন্ডারিং সাপোর্ট করে না। অনুগ্রহ করে Chrome বা Edge ব্যবহার করুন।');
  }

  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ভিডিও ক্যানভাস তৈরি করা যায়নি।');
  }

  // Ensure Bengali/Latin webfonts are loaded before rendering frames
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const bgSrc = customImageUrl || backdrop.imageUrl;
  let bgImg: HTMLImageElement | null = null;
  try {
    bgImg = await loadImage(bgSrc);
  } catch {
    bgImg = null;
  }

  const scenes = plan.scenes.length > 0
    ? plan.scenes
    : [
        {
          id: 1,
          label: 'Shorts',
          headline: plan.title,
          caption: plan.narrationScript.slice(0, 120),
          narrationPart: plan.narrationScript,
          durationSec: 12,
          motion: 'zoom_in' as const,
        },
      ];

  const sceneWeightSum = scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);

  let audioCtx: AudioContext | null = null;
  let decodedAudio: AudioBuffer | null = null;
  let totalDurationSec = sceneWeightSum;

  if (audioBase64) {
    audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    const arrayBuf = base64ToArrayBuffer(audioBase64);
    decodedAudio = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    totalDurationSec = Math.max(decodedAudio.duration + 0.5, 4);
  }

  // Map scene timings proportionally to final audio duration (so voice & captions stay synced!)
  const sceneTimings: Array<{ scene: ShortsScene; start: number; end: number }> = [];
  let cursor = 0;
  for (const scene of scenes) {
    const dur = (Math.max(2, scene.durationSec) / sceneWeightSum) * totalDurationSec;
    sceneTimings.push({ scene, start: cursor, end: cursor + dur });
    cursor += dur;
  }

  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  let analyser: AnalyserNode | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let freqData: Uint8Array<ArrayBuffer> | null = null;

  if (audioCtx && decodedAudio) {
    const dest = audioCtx.createMediaStreamDestination();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    audioSource = audioCtx.createBufferSource();
    audioSource.buffer = decodedAudio;
    audioSource.connect(analyser);
    analyser.connect(dest);
    combinedTracks.push(...dest.stream.getAudioTracks());
  }

  const combinedStream = new MediaStream(combinedTracks);
  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(combinedStream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 2_600_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (evt) => {
    if (evt.data && evt.data.size > 0) {
      chunks.push(evt.data);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const finalType = mimeType || 'video/webm';
      resolve(new Blob(chunks, { type: finalType }));
    };
    recorder.onerror = () => reject(new Error('ভিডিও রেকর্ডিং চলাকালীন ত্রুটি হয়েছে।'));
  });

  recorder.start(200);
  if (audioSource) {
    audioSource.start(0);
  }

  const startMs = performance.now();
  const totalMs = totalDurationSec * 1000;

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedMs = performance.now() - startMs;
      const elapsedSec = elapsedMs / 1000;
      const totalProgress = Math.min(1, elapsedMs / totalMs);

      let activeIdx = sceneTimings.findIndex((t) => elapsedSec >= t.start && elapsedSec < t.end);
      if (activeIdx === -1) activeIdx = sceneTimings.length - 1;
      const timing = sceneTimings[activeIdx];
      const sceneDur = Math.max(0.01, timing.end - timing.start);
      const sceneProgress = Math.min(1, Math.max(0, (elapsedSec - timing.start) / sceneDur));

      let audioLevel = 0.28;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) sum += freqData[i];
        audioLevel = Math.min(1, sum / (freqData.length * 190));
      }

      drawSceneFrame(
        ctx,
        VIDEO_WIDTH,
        VIDEO_HEIGHT,
        bgImg,
        backdrop,
        timing.scene,
        sceneProgress,
        totalProgress,
        activeIdx,
        sceneTimings.length,
        channelLabel,
        audioLevel
      );

      if (onProgress) {
        onProgress(Math.round(totalProgress * 100));
      }

      if (elapsedMs < totalMs) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  if (audioSource) {
    try {
      audioSource.stop();
    } catch {
      // Already stopped
    }
  }
  if (audioCtx) {
    await audioCtx.close().catch(() => undefined);
  }

  const blob = await stopPromise;
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    durationSec: Math.round(totalDurationSec),
    mimeType: blob.type || mimeType || 'video/webm',
  };
}
