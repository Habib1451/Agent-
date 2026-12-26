import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Film,
  ImagePlus,
  Layers,
  Lightbulb,
  LogOut,
  Mic,
  Play,
  RefreshCw,
  Trash2,
  Tv,
  Upload,
} from 'lucide-react';
import { ChannelView } from './components/ChannelView';
import { GoogleSignInScreen } from './components/GoogleSignInScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ShortsPreviewPhone } from './components/ShortsPreviewPhone';
import { UploadConfirmModal } from './components/UploadConfirmModal';
import { BACKDROP_TEMPLATES, NICHE_OPTIONS, VOICE_OPTIONS } from './constants/backdrops';
import { clearAccessToken, googleSignIn, initAuth, logout } from './lib/firebaseAuth';
import { renderShortVideo } from './lib/videoRenderer';
import {
  YouTubeApiError,
  fetchMyChannel,
  fetchMyRecentVideos,
  uploadShortToYouTube,
} from './lib/youtubeApi';
import type {
  PrivacyStatus,
  SavedDraft,
  SceneMotion,
  ScriptLanguage,
  ShortsPlan,
  TopicIdea,
  VoiceName,
  YouTubeChannel,
  YouTubeVideoItem,
} from './types/shorts';

type TabId = 'agent' | 'studio' | 'channel';
type PipelineStage = 'idle' | 'plan' | 'voice' | 'render' | 'done';

const DRAFTS_STORAGE_KEY = 'shortspilot_drafts_v1';

function loadDrafts(): SavedDraft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveDrafts(drafts: SavedDraft[]) {
  try {
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts.slice(0, 15)));
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  // Auth state (gated cleanly before showing real YouTube workspace)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Navigation
  const [activeTab, setActiveTab] = useState<TabId>('agent');

  // Agent inputs
  const [topic, setTopic] = useState('');
  const [niche, setNiche] = useState(NICHE_OPTIONS[0].label);
  const [language, setLanguage] = useState<ScriptLanguage>('bn');
  const [durationSec, setDurationSec] = useState(24);
  const [voice, setVoice] = useState<VoiceName>('Kore');
  const [backdropId, setBackdropId] = useState(BACKDROP_TEMPLATES[0].id);
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Topic ideas
  const [ideas, setIdeas] = useState<TopicIdea[]>([]);
  const [isLoadingIdeas, setIsLoadingIdeas] = useState(false);

  // Generated plan, voice, video state
  const [plan, setPlan] = useState<ShortsPlan | null>(null);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/wav');
  const [renderedBlob, setRenderedBlob] = useState<Blob | null>(null);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedDurationSec, setRenderedDurationSec] = useState<number | null>(null);

  // Pipeline & errors
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>('idle');
  const [agentError, setAgentError] = useState<string | null>(null);
  const [renderProgress, setRenderProgress] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SavedDraft[]>(() => loadDrafts());

  // YouTube channel & videos state
  const [channel, setChannel] = useState<YouTubeChannel | null>(null);
  const [videos, setVideos] = useState<YouTubeVideoItem[]>([]);
  const [isLoadingChannel, setIsLoadingChannel] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);

  // Upload confirmation modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedResult, setUploadedResult] = useState<{
    videoId: string;
    shortsUrl: string;
    studioUrl: string;
  } | null>(null);

  const selectedBackdrop = useMemo(
    () => BACKDROP_TEMPLATES.find((b) => b.id === backdropId) || BACKDROP_TEMPLATES[0],
    [backdropId]
  );

  // Clean up object URLs on unmount/replace
  useEffect(() => {
    return () => {
      if (renderedVideoUrl) URL.revokeObjectURL(renderedVideoUrl);
    };
  }, [renderedVideoUrl]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const loadYouTubeData = useCallback(async (token: string) => {
    setIsLoadingChannel(true);
    setChannelError(null);
    try {
      const ch = await fetchMyChannel(token);
      setChannel(ch);
      if (ch?.uploadsPlaylistId) {
        const list = await fetchMyRecentVideos(token, ch.uploadsPlaylistId);
        setVideos(list);
      } else {
        setVideos([]);
      }
    } catch (err) {
      if (err instanceof YouTubeApiError && err.status === 401) {
        clearAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
      } else {
        setChannelError(err instanceof Error ? err.message : 'YouTube চ্যানেলের তথ্য লোড করা যায়নি।');
      }
    } finally {
      setIsLoadingChannel(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadYouTubeData(accessToken);
    }
  }, [accessToken, needsAuth, loadYouTubeData]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setAuthNotice(
        msg.includes('popup')
          ? 'সাইন-ইন পপ-আপ বন্ধ হয়েছে বা ব্লক করা হয়েছে। অনুগ্রহ করে পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
          : msg || 'Google সাইন-ইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setChannel(null);
    setVideos([]);
    setNeedsAuth(true);
  };

  const handleSuggestIdeas = async () => {
    setIsLoadingIdeas(true);
    setAgentError(null);
    try {
      const res = await fetch('/api/agent/suggest-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ niche, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'আইডিয়া আনা যায়নি।');
      setIdeas(Array.isArray(data.ideas) ? data.ideas : []);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'আইডিয়া লোড করতে সমস্যা হয়েছে।');
    } finally {
      setIsLoadingIdeas(false);
    }
  };

  const setAudioFromBase64 = (base64: string, mime: string) => {
    setAudioBase64(base64);
    setAudioMimeType(mime);
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: mime });
    const nextUrl = URL.createObjectURL(blob);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
  };

  const runVideoRender = async (
    targetPlan: ShortsPlan,
    targetAudioBase64: string | null,
    targetAudioMime: string
  ) => {
    setPipelineStage('render');
    setRenderProgress(0);
    const rendered = await renderShortVideo({
      plan: targetPlan,
      backdrop: selectedBackdrop,
      customImageUrl,
      audioBase64: targetAudioBase64,
      audioMimeType: targetAudioMime,
      channelLabel: channel?.title || user?.displayName || 'ShortsPilot AI',
      onProgress: (pct) => setRenderProgress(pct),
    });

    setRenderedBlob(rendered.blob);
    setRenderedDurationSec(rendered.durationSec);
    setRenderedVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return rendered.url;
    });
    setPipelineStage('done');
  };

  const persistDraft = (newPlan: ShortsPlan, uploadedVideoId?: string) => {
    const id = `${Date.now()}`;
    const nextDraft: SavedDraft = {
      id,
      createdAt: new Date().toISOString(),
      topic: topic.trim() || newPlan.title,
      language,
      niche,
      backdropId,
      voice,
      plan: newPlan,
      uploadedVideoId,
    };
    setDrafts((prev) => {
      const updated = [nextDraft, ...prev.filter((d) => d.plan.title !== newPlan.title)].slice(0, 15);
      saveDrafts(updated);
      return updated;
    });
  };

  const handleRunAgent = async () => {
    const trimmedTopic = topic.trim();
    if (!trimmedTopic) {
      setAgentError('অনুগ্রহ করে ভিডিওর বিষয় (Topic) লিখুন অথবা নিচ থেকে একটি আইডিয়া বাছাই করুন।');
      return;
    }

    setAgentError(null);
    setRenderedBlob(null);
    setRenderedVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRenderedDurationSec(null);
    setUploadedResult(null);
    setActiveSceneIndex(0);

    try {
      // Step 1: Generate script, scenes, title, description, hashtags
      setPipelineStage('plan');
      const planRes = await fetch('/api/agent/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: trimmedTopic,
          niche,
          language,
          durationSec,
        }),
      });
      const planData = await planRes.json();
      if (!planRes.ok || !planData.plan) {
        throw new Error(planData.error || 'স্ক্রিপ্ট ও টাইটেল তৈরি করা যায়নি।');
      }

      const generatedPlan: ShortsPlan = planData.plan;
      setPlan(generatedPlan);
      persistDraft(generatedPlan);

      // Step 2: Generate real AI voiceover audio
      setPipelineStage('voice');
      const voiceRes = await fetch('/api/agent/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: generatedPlan.narrationScript,
          voice,
          language: language === 'en' ? 'en' : 'bn',
        }),
      });
      const voiceData = await voiceRes.json();
      if (!voiceRes.ok || typeof voiceData.audioBase64 !== 'string' || !voiceData.audioBase64) {
        throw new Error(voiceData.error || 'ভয়েসওভার অডিও তৈরি করা যায়নি।');
      }
      const nextAudioBase64: string = voiceData.audioBase64;
      const nextAudioMime: string = voiceData.mimeType || 'audio/wav';
      setAudioFromBase64(nextAudioBase64, nextAudioMime);

      // Step 3: Render real 9:16 vertical video with synced voiceover & subtitles
      await runVideoRender(generatedPlan, nextAudioBase64, nextAudioMime);
    } catch (err) {
      setPipelineStage('idle');
      setAgentError(err instanceof Error ? err.message : 'এজেন্ট প্রক্রিয়ায় ত্রুটি হয়েছে। আবার চেষ্টা করুন।');
    }
  };

  const handleRegenerateVoice = async () => {
    if (!plan) return;
    setAgentError(null);
    setPipelineStage('voice');
    try {
      const voiceRes = await fetch('/api/agent/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: plan.narrationScript,
          voice,
          language: language === 'en' ? 'en' : 'bn',
        }),
      });
      const voiceData = await voiceRes.json();
      if (!voiceRes.ok || !voiceData.audioBase64) {
        throw new Error(voiceData.error || 'ভয়েসওভার তৈরি করা যায়নি।');
      }
      setAudioFromBase64(voiceData.audioBase64, voiceData.mimeType || 'audio/wav');
      setPipelineStage('idle');
    } catch (err) {
      setPipelineStage('idle');
      setAgentError(err instanceof Error ? err.message : 'ভয়েসওভার ত্রুটি।');
    }
  };

  const handleManualRender = async () => {
    if (!plan) return;
    setAgentError(null);
    try {
      await runVideoRender(plan, audioBase64, audioMimeType);
    } catch (err) {
      setPipelineStage('idle');
      setAgentError(err instanceof Error ? err.message : 'ভিডিও রেন্ডার করা যায়নি।');
    }
  };

  const handleConfirmUpload = async (opts: {
    privacyStatus: PrivacyStatus;
    madeForKids: boolean;
    categoryId: string;
  }) => {
    if (!plan || !renderedBlob || !accessToken) return;
    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    try {
      const result = await uploadShortToYouTube(
        accessToken,
        renderedBlob,
        {
          title: plan.title,
          description: plan.description,
          hashtags: plan.hashtags,
          tags: plan.tags,
          categoryId: opts.categoryId,
          privacyStatus: opts.privacyStatus,
          madeForKids: opts.madeForKids,
        },
        (pct) => setUploadProgress(pct)
      );
      setUploadedResult(result);
      persistDraft(plan, result.videoId);
      loadYouTubeData(accessToken);
    } catch (err) {
      if (err instanceof YouTubeApiError && err.status === 401) {
        clearAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setIsUploadModalOpen(false);
        setAuthNotice(err.message);
      } else {
        setUploadError(err instanceof Error ? err.message : 'YouTube আপলোড ব্যর্থ হয়েছে।');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const copyText = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const updateScene = (index: number, patch: Partial<{ headline: string; caption: string; durationSec: number; motion: SceneMotion }>) => {
    if (!plan) return;
    const nextScenes = plan.scenes.map((scene, idx) => (idx === index ? { ...scene, ...patch } : scene));
    setPlan({ ...plan, scenes: nextScenes });
  };

  const isBusy = pipelineStage === 'plan' || pipelineStage === 'voice' || pipelineStage === 'render';

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
        <div className="flex flex-col items-center gap-3 text-zinc-600">
          <RefreshCw className="h-6 w-6 animate-spin text-[#DC2626]" />
          <p className="text-sm font-medium">লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <>
        <GoogleSignInScreen
          onSignIn={handleLogin}
          isSigningIn={isLoggingIn}
          notice={authNotice}
        />
        <OfflineIndicator />
      </>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'agent', label: 'এজেন্ট', icon: <Film className="h-5 w-5" /> },
    { id: 'studio', label: 'স্টুডিও', icon: <Layers className="h-5 w-5" /> },
    { id: 'channel', label: 'চ্যানেল', icon: <Tv className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111318] pb-20 md:pb-10">
      {/* Top Bar Contract: Zone 1 Wordmark — Zone 2 Concise Links — Zone 3 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          <button
            type="button"
            onClick={() => setActiveTab('agent')}
            className="text-lg font-extrabold tracking-tight text-[#111318] whitespace-nowrap shrink-0"
          >
            ShortsPilot
          </button>

          <nav className="hidden items-center gap-7 md:flex" aria-label="প্রধান নেভিগেশন">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-[#111318]'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#DC2626]" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleLogout}
              title="সাইন আউট"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">সাইন আউট</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'agent' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Workbench: Prompt, Settings, Pipeline, SEO Package */}
            <div className="space-y-6 lg:col-span-7">
              <div>
                <h1 className="text-balance text-2xl font-bold tracking-tight text-[#111318] sm:text-3xl">
                  নতুন YouTube Shorts তৈরি করুন
                </h1>
                <p className="mt-1.5 text-sm text-zinc-600">
                  বিষয় লিখলে এজেন্ট স্ক্রিপ্ট, টাইটেল, ডেসক্রিপশন, হ্যাশট্যাগ, ভয়েসওভার ও 9:16 ভিডিও তৈরি করে দেবে।
                </p>
              </div>

              <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-5">
                {/* Niche quick select */}
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#111318]">বিষয়ের ধরন</span>
                    <button
                      type="button"
                      onClick={handleSuggestIdeas}
                      disabled={isLoadingIdeas}
                      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] whitespace-nowrap disabled:opacity-60"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      <span>{isLoadingIdeas ? 'খোঁজা হচ্ছে...' : 'আইডিয়া সাজেস্ট করুন'}</span>
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {NICHE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNiche(opt.label)}
                        className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          niche === opt.label
                            ? 'bg-[#111318] text-white'
                            : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI suggested ideas list */}
                {ideas.length > 0 && (
                  <div className="space-y-2 border-t border-zinc-100 pt-4">
                    <p className="text-xs font-semibold text-zinc-500">সাজেস্ট করা টপিক (ক্লিক করে নির্বাচন করুন)</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ideas.map((idea, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setTopic(idea.title)}
                          className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left transition-colors hover:border-[#DC2626] hover:bg-white"
                        >
                          <p className="text-xs font-semibold text-[#111318]">{idea.title}</p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-zinc-600">{idea.hook}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Topic textarea */}
                <div>
                  <label htmlFor="topic-input" className="block text-sm font-semibold text-[#111318]">
                    ভিডিওর বিষয় (Topic)
                  </label>
                  <textarea
                    id="topic-input"
                    rows={3}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="যেমন: ২০২৬ সালে ফোনে বসে এআই দিয়ে সময় বাঁচানোর ৩টি সহজ উপায়"
                    className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm leading-relaxed text-[#111318] placeholder:text-zinc-400 focus:border-[#111318] focus:outline-none focus:ring-2 focus:ring-[#111318]/10"
                  />
                </div>

                {/* Language, duration, voice controls */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="lang-select" className="block text-xs font-semibold text-zinc-600">
                      ভাষা
                    </label>
                    <select
                      id="lang-select"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as ScriptLanguage)}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-[#111318]"
                    >
                      <option value="bn">বাংলা</option>
                      <option value="mixed">বাংলা + English</option>
                      <option value="en">English</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="dur-select" className="block text-xs font-semibold text-zinc-600">
                      লক্ষ্য দৈর্ঘ্য
                    </label>
                    <select
                      id="dur-select"
                      value={durationSec}
                      onChange={(e) => setDurationSec(Number(e.target.value))}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm tabular-nums text-[#111318]"
                    >
                      <option value={18}>18 সেকেন্ড</option>
                      <option value={24}>24 সেকেন্ড</option>
                      <option value={35}>35 সেকেন্ড</option>
                      <option value={45}>45 সেকেন্ড</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="voice-select" className="block text-xs font-semibold text-zinc-600">
                      ভয়েসওভার
                    </label>
                    <select
                      id="voice-select"
                      value={voice}
                      onChange={(e) => setVoice(e.target.value as VoiceName)}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-[#111318]"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} — {v.desc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Backdrop picker */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-600">ভিডিও ব্যাকগ্রাউন্ড</span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold text-zinc-800 hover:text-[#DC2626]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>নিজের ছবি দিন</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCustomImageUpload}
                      className="hidden"
                    />
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-2.5">
                    {BACKDROP_TEMPLATES.map((tpl) => {
                      const active = !customImageUrl && backdropId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setCustomImageUrl(null);
                            setBackdropId(tpl.id);
                          }}
                          className={`group relative aspect-[9/16] overflow-hidden rounded-xl border-2 transition-colors ${
                            active ? 'border-[#DC2626]' : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <img
                            src={tpl.imageUrl}
                            alt={tpl.nameBn}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                            <span className="block truncate text-[10px] font-semibold text-white">
                              {tpl.nameBn}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {customImageUrl && (
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-600">
                      <span>নিজের আপলোড করা ব্যাকগ্রাউন্ড সক্রিয়</span>
                      <button
                        type="button"
                        onClick={() => setCustomImageUrl(null)}
                        className="font-semibold text-[#DC2626] hover:underline"
                      >
                        বাদ দিন
                      </button>
                    </div>
                  )}
                </div>

                {agentError && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {agentError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleRunAgent}
                  disabled={isBusy}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 text-sm font-bold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-65"
                >
                  {isBusy ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>
                        {pipelineStage === 'plan'
                          ? 'স্ক্রিপ্ট ও হ্যাশট্যাগ তৈরি হচ্ছে...'
                          : pipelineStage === 'voice'
                            ? 'এআই ভয়েসওভার তৈরি হচ্ছে...'
                            : `9:16 ভিডিও রেন্ডার হচ্ছে (${renderProgress}%)`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>এক ক্লিকে শর্টস তৈরি করুন</span>
                    </>
                  )}
                </button>

                {/* Live agent pipeline progress */}
                {(isBusy || pipelineStage === 'done') && (
                  <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 pt-4 text-xs">
                    {[
                      { id: 'plan', label: '১. স্ক্রিপ্ট ও SEO' },
                      { id: 'voice', label: '২. ভয়েসওভার' },
                      { id: 'render', label: '৩. ভিডিও রেন্ডার' },
                    ].map((step, idx) => {
                      const order = ['plan', 'voice', 'render', 'done'];
                      const currIdx = order.indexOf(pipelineStage);
                      const isDone = currIdx > idx || pipelineStage === 'done';
                      const isActive = pipelineStage === step.id;
                      return (
                        <div
                          key={step.id}
                          className={`rounded-lg px-2.5 py-2 font-medium ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-800'
                              : isActive
                                ? 'bg-zinc-900 text-white'
                                : 'bg-zinc-100 text-zinc-500'
                          }`}
                        >
                          {isDone ? '✓ ' : ''}
                          {step.label}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Generated YouTube Metadata Package */}
              {plan && (
                <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-[#111318]">YouTube টাইটেল, ডেসক্রিপশন ও হ্যাশট্যাগ</h2>
                    {renderedBlob && (
                      <button
                        type="button"
                        onClick={() => {
                          setUploadError(null);
                          setIsUploadModalOpen(true);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>YouTube-এ আপলোড</span>
                      </button>
                    )}
                  </div>

                  {/* Title */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="meta-title" className="text-xs font-semibold text-zinc-600">
                        টাইটেল ({plan.title.length}/100)
                      </label>
                      <button
                        type="button"
                        onClick={() => copyText('title', plan.title)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#111318]"
                      >
                        {copiedField === 'title' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedField === 'title' ? 'কপি হয়েছে' : 'কপি'}</span>
                      </button>
                    </div>
                    <input
                      id="meta-title"
                      type="text"
                      value={plan.title}
                      onChange={(e) => setPlan({ ...plan, title: e.target.value })}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-sm font-semibold text-[#111318]"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="meta-desc" className="text-xs font-semibold text-zinc-600">
                        ডেসক্রিপশন
                      </label>
                      <button
                        type="button"
                        onClick={() => copyText('desc', `${plan.description}\n\n${plan.hashtags.join(' ')}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#111318]"
                      >
                        {copiedField === 'desc' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedField === 'desc' ? 'কপি হয়েছে' : 'কপি'}</span>
                      </button>
                    </div>
                    <textarea
                      id="meta-desc"
                      rows={4}
                      value={plan.description}
                      onChange={(e) => setPlan({ ...plan, description: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#111318]"
                    />
                  </div>

                  {/* Hashtags */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-600">হ্যাশট্যাগ</span>
                      <button
                        type="button"
                        onClick={() => copyText('hashtags', plan.hashtags.join(' '))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#111318]"
                      >
                        {copiedField === 'hashtags' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedField === 'hashtags' ? 'কপি হয়েছে' : 'সব কপি'}</span>
                      </button>
                    </div>
                    <p className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-[#111318]">
                      {plan.hashtags.join('  ')}
                    </p>
                  </div>

                  {/* Tags & Pinned comment */}
                  <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                    <div>
                      <span className="text-xs font-semibold text-zinc-600">SEO ট্যাগসমূহ</span>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-700">{plan.tags.join(', ')}</p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-zinc-600">পিন্ড কমেন্ট আইডিয়া</span>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-700">{plan.pinnedComment}</p>
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* Right Column: Live Sticky 9:16 Preview Phone */}
            <aside className="lg:sticky lg:top-24 lg:col-span-5">
              <ShortsPreviewPhone
                plan={plan}
                backdrop={selectedBackdrop}
                customImageUrl={customImageUrl}
                channelLabel={channel?.title || user?.displayName || 'ShortsPilot AI'}
                activeSceneIndex={activeSceneIndex}
                onSceneSelect={setActiveSceneIndex}
                audioUrl={audioUrl}
                renderedVideoUrl={renderedVideoUrl}
                renderedDurationSec={renderedDurationSec}
                isRendering={pipelineStage === 'render'}
                renderProgress={renderProgress}
                onRenderVideo={handleManualRender}
                onOpenUploadModal={() => {
                  setUploadError(null);
                  setIsUploadModalOpen(true);
                }}
              />
            </aside>
          </div>
        )}

        {activeTab === 'studio' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-7">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#111318]">সিন ও স্ক্রিপ্ট স্টুডিও</h1>
                <p className="mt-1 text-sm text-zinc-600">
                  প্রতিটি দৃশ্যের লেখা ও ভয়েস স্ক্রিপ্ট এডিট করে নতুনভাবে 9:16 ভিডিও রেন্ডার করুন।
                </p>
              </div>

              {plan ? (
                <div className="space-y-4">
                  <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="narration-edit" className="text-sm font-bold text-[#111318]">
                        ভয়েসওভার স্ক্রিপ্ট
                      </label>
                      <button
                        type="button"
                        onClick={handleRegenerateVoice}
                        disabled={isBusy}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
                      >
                        <Mic className="h-3.5 w-3.5 text-[#DC2626]" />
                        <span>ভয়েস পুনরায় তৈরি</span>
                      </button>
                    </div>
                    <textarea
                      id="narration-edit"
                      rows={4}
                      value={plan.narrationScript}
                      onChange={(e) => setPlan({ ...plan, narrationScript: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#111318]"
                    />
                  </section>

                  {plan.scenes.map((scene, idx) => (
                    <section
                      key={scene.id}
                      onClick={() => setActiveSceneIndex(idx)}
                      className={`rounded-2xl border bg-white p-5 transition-colors cursor-pointer ${
                        activeSceneIndex === idx ? 'border-[#111318]' : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-zinc-500 tabular-nums">
                          দৃশ্য {String(idx + 1).padStart(2, '0')} · {scene.label}
                        </span>
                        <select
                          value={scene.motion}
                          onChange={(e) => updateScene(idx, { motion: e.target.value as SceneMotion })}
                          className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-800"
                        >
                          <option value="zoom_in">Zoom In</option>
                          <option value="zoom_out">Zoom Out</option>
                          <option value="pan_up">Pan Up</option>
                          <option value="pan_left">Pan Left</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={scene.headline}
                        onChange={(e) => updateScene(idx, { headline: e.target.value })}
                        className="mt-3 min-h-[40px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-bold text-[#111318]"
                      />
                      <textarea
                        rows={2}
                        value={scene.caption}
                        onChange={(e) => updateScene(idx, { caption: e.target.value })}
                        className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-800"
                      />
                    </section>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
                  <Layers className="mx-auto h-10 w-10 text-zinc-400" />
                  <h2 className="mt-3 text-base font-bold text-[#111318]">এখনো কোনো স্ক্রিপ্ট খোলা নেই</h2>
                  <p className="mt-1.5 text-sm text-zinc-600">
                    এজেন্ট ট্যাব থেকে একটি শর্টস তৈরি করুন অথবা নিচের সংরক্ষিত খসড়া থেকে লোড করুন।
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('agent')}
                    className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-[#111318] px-5 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    এজেন্টে যান
                  </button>
                </div>
              )}

              {/* Saved local drafts */}
              <section className="pt-4">
                <h2 className="text-base font-bold text-[#111318]">সংরক্ষিত খসড়া</h2>
                {drafts.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-500">আপনার তৈরি করা স্ক্রিপ্ট ও হ্যাশট্যাগ এখানে স্বয়ংক্রিয়ভাবে জমা থাকবে।</p>
                ) : (
                  <div className="mt-3 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
                    {drafts.map((draft) => (
                      <div key={draft.id} className="flex items-center justify-between gap-4 p-4">
                        <button
                          type="button"
                          onClick={() => {
                            setTopic(draft.topic);
                            setPlan(draft.plan);
                            setBackdropId(draft.backdropId);
                            setVoice(draft.voice);
                            setActiveSceneIndex(0);
                            setRenderedBlob(null);
                            setRenderedVideoUrl(null);
                            setActiveTab('agent');
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-semibold text-[#111318] hover:text-[#DC2626]">
                            {draft.plan.title}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {draft.niche} · {new Date(draft.createdAt).toLocaleDateString('bn-BD')}
                            {draft.uploadedVideoId ? ' · আপলোড সম্পন্ন' : ''}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = drafts.filter((d) => d.id !== draft.id);
                            setDrafts(updated);
                            saveDrafts(updated);
                          }}
                          aria-label="খসড়া মুছে ফেলুন"
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="lg:sticky lg:top-24 lg:col-span-5">
              <ShortsPreviewPhone
                plan={plan}
                backdrop={selectedBackdrop}
                customImageUrl={customImageUrl}
                channelLabel={channel?.title || user?.displayName || 'ShortsPilot AI'}
                activeSceneIndex={activeSceneIndex}
                onSceneSelect={setActiveSceneIndex}
                audioUrl={audioUrl}
                renderedVideoUrl={renderedVideoUrl}
                renderedDurationSec={renderedDurationSec}
                isRendering={pipelineStage === 'render'}
                renderProgress={renderProgress}
                onRenderVideo={handleManualRender}
                onOpenUploadModal={() => {
                  setUploadError(null);
                  setIsUploadModalOpen(true);
                }}
              />
            </aside>
          </div>
        )}

        {activeTab === 'channel' && (
          <ChannelView
            channel={channel}
            videos={videos}
            isLoading={isLoadingChannel}
            error={channelError}
            onRefresh={() => accessToken && loadYouTubeData(accessToken)}
            onReauth={handleLogin}
            onCreateFirstShort={() => setActiveTab('agent')}
          />
        )}
      </main>

      {/* Mobile fixed bottom navigation bar (56px, respects 15% mobile sticky cap with 56px top bar) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-14 grid-cols-3">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[#DC2626]' : 'text-zinc-500'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mandatory explicit confirmation dialog before uploading to YouTube */}
      {plan && (
        <UploadConfirmModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          plan={plan}
          videoSizeBytes={renderedBlob?.size || 0}
          channelTitle={channel?.title || user?.displayName || 'YouTube Channel'}
          isUploading={isUploading}
          uploadProgress={uploadProgress}
          uploadError={uploadError}
          uploadedResult={uploadedResult}
          onConfirmUpload={handleConfirmUpload}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
