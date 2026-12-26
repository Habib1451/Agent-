import React from 'react';
import { ExternalLink, RefreshCw, Video } from 'lucide-react';
import type { YouTubeChannel, YouTubeVideoItem } from '../types/shorts';

interface ChannelViewProps {
  channel: YouTubeChannel | null;
  videos: YouTubeVideoItem[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onReauth: () => void;
  onCreateFirstShort: () => void;
}

function formatCompact(val: string | undefined): string {
  if (!val) return '0';
  if (val === 'গোপন') return val;
  const num = Number(val);
  if (!Number.isFinite(num)) return val;
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(num);
}

function formatDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const ChannelView: React.FC<ChannelViewProps> = ({
  channel,
  videos,
  isLoading,
  error,
  onRefresh,
  onReauth,
  onCreateFirstShort,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <h2 className="text-base font-bold text-red-900">চ্যানেলের তথ্য লোড করা যায়নি</h2>
        <p className="mt-2 text-sm leading-relaxed text-red-800">{error}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#111318] px-4 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            <RefreshCw className="h-4 w-4" />
            <span>আবার চেষ্টা করুন</span>
          </button>
          <button
            type="button"
            onClick={onReauth}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
          >
            <span>পুনরায় Google সাইন ইন</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Real connected channel card */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {channel?.thumbnailUrl ? (
              <img
                src={channel.thumbnailUrl}
                alt={channel.title}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full border border-zinc-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
                <Video className="h-7 w-7" />
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-[#111318]">{channel?.title || 'সংযুক্ত YouTube চ্যানেল'}</h2>
              <p className="mt-0.5 text-sm text-zinc-500">
                {channel?.customUrl || 'YouTube Data API v3 সংযুক্ত'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4" />
            <span>রিফ্রেশ</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-zinc-100 pt-5">
          <div>
            <p className="text-xs font-medium text-zinc-500">সাবস্ক্রাইবার</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
              {formatCompact(channel?.subscriberCount)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-zinc-500">মোট ভিডিও</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
              {formatCompact(channel?.videoCount)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-zinc-500">মোট ভিউ</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
              {formatCompact(channel?.viewCount)}
            </p>
          </div>
        </div>
      </section>

      {/* Real uploaded videos grid */}
      <section>
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-[#111318]">সাম্প্রতিক আপলোডসমূহ</h3>
          <span className="text-xs font-medium text-zinc-500 tabular-nums">{videos.length} টি ভিডিও</span>
        </div>

        {videos.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
            <Video className="mx-auto h-10 w-10 text-zinc-400" />
            <h4 className="mt-3 text-base font-bold text-[#111318]">এখনো কোনো ভিডিও পাওয়া যায়নি</h4>
            <p className="mt-1.5 text-sm text-zinc-600">
              এজেন্ট ট্যাব থেকে আপনার প্রথম YouTube Shorts তৈরি করে এখানে আপলোড করুন।
            </p>
            <button
              type="button"
              onClick={onCreateFirstShort}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#DC2626] px-5 text-sm font-semibold text-white hover:bg-[#B91C1C]"
            >
              প্রথম শর্টস তৈরি করুন
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video) => (
              <a
                key={video.id}
                href={`https://youtube.com/shorts/${video.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-zinc-100">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-400">
                      <Video className="h-8 w-8" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-[#111318] group-hover:text-[#DC2626]">
                    {video.title}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
                    <span className="tabular-nums">
                      {formatCompact(video.viewCount)} ভিউ
                      {video.publishedAt ? ` · ${formatDate(video.publishedAt)}` : ''}
                      {video.privacyStatus ? ` · ${video.privacyStatus}` : ''}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
