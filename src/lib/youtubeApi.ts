import type { PrivacyStatus, YouTubeChannel, YouTubeVideoItem } from '../types/shorts';

export class YouTubeApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'YouTubeApiError';
    this.status = status;
    this.code = code;
  }
}

function parseYouTubeError(status: number, bodyText: string): YouTubeApiError {
  try {
    const parsed = JSON.parse(bodyText);
    const reason = parsed?.error?.errors?.[0]?.reason || '';
    const msg = parsed?.error?.message || '';

    if (status === 401 || reason === 'authError') {
      return new YouTubeApiError(
        'আপনার ইউটিউব সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় Google দিয়ে সাইন ইন করুন।',
        401,
        'UNAUTHORIZED'
      );
    }
    if (reason === 'accessNotConfigured' || /has not been used in project|is disabled/i.test(msg)) {
      return new YouTubeApiError(
        'Google Cloud প্রকল্পে YouTube Data API v3 এখনো চালু করা হয়নি। Cloud Console থেকে YouTube Data API v3 চালু করে আবার চেষ্টা করুন।',
        403,
        'API_DISABLED'
      );
    }
    if (reason === 'youtubeSignupRequired' || reason === 'channelNotFound') {
      return new YouTubeApiError(
        'এই Google অ্যাকাউন্টে এখনো কোনো YouTube চ্যানেল তৈরি নেই। আগে একটি চ্যানেল তৈরি করে আবার চেষ্টা করুন।',
        403,
        'NO_CHANNEL'
      );
    }
    if (reason === 'quotaExceeded') {
      return new YouTubeApiError(
        'আজকের YouTube API আপলোড কোটা শেষ হয়ে গেছে। আগামীকাল আবার চেষ্টা করুন।',
        403,
        'QUOTA_EXCEEDED'
      );
    }
    if (status === 403) {
      return new YouTubeApiError(
        msg || 'YouTube আপলোডের অনুমতি নেই। পুনরায় সাইন ইন করে অনুমতি নিশ্চিত করুন।',
        403,
        reason || 'FORBIDDEN'
      );
    }
    return new YouTubeApiError(msg || `YouTube API ত্রুটি (HTTP ${status})`, status, reason);
  } catch {
    if (status === 401) {
      return new YouTubeApiError(
        'আপনার ইউটিউব সেশনের মেয়াদ শেষ হয়েছে। পুনরায় সাইন ইন করুন।',
        401,
        'UNAUTHORIZED'
      );
    }
    return new YouTubeApiError(`YouTube API ত্রুটি (HTTP ${status})`, status);
  }
}

export async function fetchMyChannel(accessToken: string): Promise<YouTubeChannel | null> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const text = await res.text();
  if (!res.ok) {
    throw parseYouTubeError(res.status, text);
  }
  const data = JSON.parse(text);
  const item = data?.items?.[0];
  if (!item) return null;

  return {
    id: item.id,
    title: item.snippet?.title || 'YouTube Channel',
    customUrl: item.snippet?.customUrl,
    thumbnailUrl: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url,
    subscriberCount: item.statistics?.hiddenSubscriberCount ? 'গোপন' : String(item.statistics?.subscriberCount ?? '0'),
    videoCount: String(item.statistics?.videoCount ?? '0'),
    viewCount: String(item.statistics?.viewCount ?? '0'),
    uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads,
  };
}

export async function fetchMyRecentVideos(
  accessToken: string,
  uploadsPlaylistId?: string
): Promise<YouTubeVideoItem[]> {
  if (!uploadsPlaylistId) return [];

  const listRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=12&playlistId=${encodeURIComponent(
      uploadsPlaylistId
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const listText = await listRes.text();
  if (!listRes.ok) {
    throw parseYouTubeError(listRes.status, listText);
  }
  const listData = JSON.parse(listText);
  const items: Array<{ snippet?: Record<string, any>; contentDetails?: { videoId?: string } }> = listData?.items || [];
  const videoIds = items.map((i) => i.contentDetails?.videoId).filter((v): v is string => Boolean(v));
  if (videoIds.length === 0) return [];

  const statsRes = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics,status&id=${encodeURIComponent(videoIds.join(','))}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const statsMap = new Map<string, { viewCount?: string; privacyStatus?: string }>();
  if (statsRes.ok) {
    const statsData = await statsRes.json();
    for (const v of statsData?.items || []) {
      statsMap.set(v.id, {
        viewCount: v.statistics?.viewCount,
        privacyStatus: v.status?.privacyStatus,
      });
    }
  }

  return items
    .map((item) => {
      const id = item.contentDetails?.videoId || '';
      const meta = statsMap.get(id);
      return {
        id,
        title: item.snippet?.title || 'Untitled Video',
        publishedAt: item.snippet?.publishedAt || '',
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url,
        viewCount: meta?.viewCount,
        privacyStatus: meta?.privacyStatus,
      };
    })
    .filter((v) => Boolean(v.id));
}

export interface UploadMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  categoryId: string;
  privacyStatus: PrivacyStatus;
  madeForKids: boolean;
}

export async function uploadShortToYouTube(
  accessToken: string,
  videoBlob: Blob,
  metadata: UploadMetadata,
  onProgress?: (percent: number) => void
): Promise<{ videoId: string; shortsUrl: string; studioUrl: string }> {
  const hashtagLine = metadata.hashtags
    .map((h) => (h.startsWith('#') ? h : `#${h}`))
    .join(' ');
  const fullDescription = metadata.description.includes('#Shorts')
    ? metadata.description
    : `${metadata.description.trim()}\n\n${hashtagLine}`.trim();

  const payload = {
    snippet: {
      title: metadata.title.trim().slice(0, 100),
      description: fullDescription.slice(0, 4900),
      tags: metadata.tags.slice(0, 15),
      categoryId: metadata.categoryId || '22',
    },
    status: {
      privacyStatus: metadata.privacyStatus,
      selfDeclaredMadeForKids: metadata.madeForKids,
    },
  };

  const contentType = videoBlob.type || 'video/webm';

  // Step 1: Initiate resumable upload session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBlob.size),
        'X-Upload-Content-Type': contentType,
      },
      body: JSON.stringify(payload),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw parseYouTubeError(initRes.status, errText);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new YouTubeApiError('YouTube আপলোড সেশন লিংক পাওয়া যায়নি।', 502);
  }

  // Step 2: Upload video binary with live progress via XMLHttpRequest
  const uploadedJson = await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else {
        reject(parseYouTubeError(xhr.status, xhr.responseText));
      }
    };

    xhr.onerror = () => {
      reject(new YouTubeApiError('নেটওয়ার্ক সমস্যার কারণে ভিডিও আপলোড সম্পন্ন হয়নি।', 0));
    };

    xhr.send(videoBlob);
  });

  const parsed = JSON.parse(uploadedJson);
  const videoId = String(parsed?.id || '');
  if (!videoId) {
    throw new YouTubeApiError('ভিডিও আপলোড হয়েছে কিন্তু ভিডিও আইডি পাওয়া যায়নি।', 502);
  }

  return {
    videoId,
    shortsUrl: `https://youtube.com/shorts/${videoId}`,
    studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
  };
}
