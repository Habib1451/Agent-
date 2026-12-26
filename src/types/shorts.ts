export type ScriptLanguage = 'bn' | 'en' | 'mixed';
export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type SceneMotion = 'zoom_in' | 'zoom_out' | 'pan_up' | 'pan_left';
export type PrivacyStatus = 'private' | 'unlisted' | 'public';

export interface ShortsScene {
  id: number;
  label: string;
  headline: string;
  caption: string;
  narrationPart: string;
  durationSec: number;
  motion: SceneMotion;
}

export interface ShortsPlan {
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
  pinnedComment: string;
  categoryId: string;
  narrationScript: string;
  scenes: ShortsScene[];
}

export interface TopicIdea {
  title: string;
  hook: string;
}

export interface SavedDraft {
  id: string;
  createdAt: string;
  topic: string;
  language: ScriptLanguage;
  niche: string;
  backdropId: string;
  voice: VoiceName;
  plan: ShortsPlan;
  uploadedVideoId?: string;
}

export interface YouTubeChannel {
  id: string;
  title: string;
  customUrl?: string;
  thumbnailUrl?: string;
  subscriberCount: string;
  videoCount: string;
  viewCount: string;
  uploadsPlaylistId?: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  publishedAt: string;
  thumbnailUrl?: string;
  viewCount?: string;
  privacyStatus?: string;
}

export interface BackdropTemplate {
  id: string;
  nameBn: string;
  nameEn: string;
  imageUrl: string;
  accentColor: string;
  overlayGradient: string;
  scrimAlpha: number;
}
