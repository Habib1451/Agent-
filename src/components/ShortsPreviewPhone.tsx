import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RefreshCw, Upload, Volume2 } from 'lucide-react';
import { drawSceneFrame } from '../lib/videoRenderer';
import type { BackdropTemplate, ShortsPlan } from '../types/shorts';

interface ShortsPreviewPhoneProps {
  plan: ShortsPlan | null;
  backdrop: BackdropTemplate;
  customImageUrl: string | null;
  channelLabel: string;
  activeSceneIndex: number;
  onSceneSelect: (index: number) => void;
  audioUrl: string | null;
  renderedVideoUrl: string | null;
  renderedDurationSec: number | null;
  isRendering: boolean;
  renderProgress: number;
  onRenderVideo: () => void;
  onOpenUploadModal: () => void;
}

export const ShortsPreviewPhone: React.FC<ShortsPreviewPhoneProps> = ({
  plan,
  backdrop,
  customImageUrl,
  channelLabel,
  activeSceneIndex,
  onSceneSelect,
  audioUrl,
  renderedVideoUrl,
  renderedDurationSec,
  isRendering,
  renderProgress,
  onRenderVideo,
  onOpenUploadModal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showRendered, setShowRendered] = useState(true);
  const [imgObj, setImgObj] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const src = customImageUrl || backdrop.imageUrl;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setImgObj(img);
    img.onerror = () => setImgObj(null);
    img.src = src;
  }, [backdrop.imageUrl, customImageUrl]);

  useEffect(() => {
    if (renderedVideoUrl) setShowRendered(true);
  }, [renderedVideoUrl]);

  useEffect(() => {
    if (!plan || (renderedVideoUrl && showRendered)) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const safeIdx = Math.min(Math.max(0, activeSceneIndex), Math.max(0, plan.scenes.length - 1));
    const scene = plan.scenes[safeIdx] || {
      id: 1,
      label: 'Shorts',
      headline: plan.title,
      caption: plan.narrationScript.slice(0, 120),
      narrationPart: plan.narrationScript,
      durationSec: 12,
      motion: 'zoom_in' as const,
    };

    const draw = () => {
      drawSceneFrame(
        ctx,
        canvas.width,
        canvas.height,
        imgObj,
        backdrop,
        scene,
        0.55,
        (safeIdx + 0.55) / Math.max(1, plan.scenes.length),
        safeIdx,
        Math.max(1, plan.scenes.length),
        channelLabel,
        0.38
      );
    };

    draw();
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => undefined);
    }
  }, [plan, imgObj, backdrop, activeSceneIndex, channelLabel, renderedVideoUrl, showRendered]);

  const toggleAudio = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      await el.play().catch(() => undefined);
      setIsPlayingAudio(true);
    } else {
      el.pause();
      setIsPlayingAudio(false);
    }
  };

  const handleDownload = () => {
    if (!renderedVideoUrl) return;
    const a = document.createElement('a');
    a.href = renderedVideoUrl;
    a.download = `shorts-${Date.now()}.webm`;
    a.click();
  };

  return (
    <div className="flex flex-col items-center">
      {renderedVideoUrl && (
        <div className="mb-3 flex w-full max-w-[320px] items-center gap-1 rounded-xl bg-zinc-200/70 p-1">
          <button
            type="button"
            onClick={() => setShowRendered(false)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              !showRendered ? 'bg-white text-[#111318] shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            দৃশ্য প্রিভিউ
          </button>
          <button
            type="button"
            onClick={() => setShowRendered(true)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              showRendered ? 'bg-white text-[#111318] shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            তৈরি ভিডিও
          </button>
        </div>
      )}

      <div className="relative aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-[28px] border border-zinc-300 bg-[#0D0F14] shadow-sm">
        {renderedVideoUrl && showRendered ? (
          <video
            src={renderedVideoUrl}
            controls
            playsInline
            className="h-full w-full object-cover"
          />
        ) : plan ? (
          <canvas ref={canvasRef} width={540} height={960} className="h-full w-full object-cover" />
        ) : (
          <div className="relative h-full w-full">
            <img
              src={customImageUrl || backdrop.imageUrl}
              alt={backdrop.nameBn}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/30" />
            <div className="absolute inset-x-6 bottom-12 text-white">
              <p className="text-xs font-medium text-white/75">9:16 Vertical Preview</p>
              <p className="mt-2 text-xl font-bold leading-snug">
                বিষয় লিখে এজেন্ট চালালে এখানে আপনার শর্টস তৈরি হবে
              </p>
            </div>
          </div>
        )}

        {isRendering && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center text-white backdrop-blur-sm">
            <RefreshCw className="h-8 w-8 animate-spin text-[#DC2626]" />
            <p className="mt-4 text-sm font-semibold">9:16 ভিডিও রেন্ডার হচ্ছে...</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{renderProgress}%</p>
            <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-[#DC2626] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${Math.max(0.02, renderProgress / 100)})` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Scene quick selector */}
      {plan && plan.scenes.length > 0 && (!renderedVideoUrl || !showRendered) && (
        <div className="mt-3 flex w-full max-w-[320px] items-center justify-center gap-1.5 overflow-x-auto pb-1">
          {plan.scenes.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSceneSelect(idx)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                idx === activeSceneIndex
                  ? 'bg-[#111318] text-white'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              দৃশ্য {idx + 1}
            </button>
          ))}
        </div>
      )}

      {/* Voiceover audio preview bar */}
      {audioUrl && (
        <div className="mt-3 flex w-full max-w-[320px] items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-800">
            <Volume2 className="h-4 w-4 text-[#DC2626]" />
            <span>এআই ভয়েসওভার</span>
          </div>
          <audio
            ref={audioRef}
            src={audioUrl}
            onEnded={() => setIsPlayingAudio(false)}
            onPause={() => setIsPlayingAudio(false)}
            onPlay={() => setIsPlayingAudio(true)}
            className="hidden"
          />
          <button
            type="button"
            onClick={toggleAudio}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-900 hover:bg-zinc-200"
          >
            {isPlayingAudio ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlayingAudio ? 'থামান' : 'শুনুন'}</span>
          </button>
        </div>
      )}

      {/* Action buttons under preview */}
      {plan && (
        <div className="mt-3 flex w-full max-w-[320px] flex-col gap-2">
          <button
            type="button"
            onClick={onRenderVideo}
            disabled={isRendering}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-[#111318] transition-colors hover:bg-zinc-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isRendering ? 'animate-spin' : ''}`} />
            <span>{renderedVideoUrl ? 'ভিডিও পুনরায় রেন্ডার করুন' : '9:16 ভিডিও তৈরি করুন'}</span>
          </button>

          {renderedVideoUrl && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900 hover:bg-zinc-100"
              >
                <Download className="h-4 w-4" />
                <span>ডাউনলোড</span>
              </button>
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                <Upload className="h-4 w-4" />
                <span>YouTube আপলোড</span>
              </button>
            </div>
          )}

          {renderedDurationSec !== null && (
            <p className="text-center text-xs text-zinc-500 tabular-nums">
              দৈর্ঘ্য {renderedDurationSec} সেকেন্ড · 720×1280 ভার্টিক্যাল
            </p>
          )}
        </div>
      )}
    </div>
  );
};
