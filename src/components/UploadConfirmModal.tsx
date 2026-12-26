import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Upload, X } from 'lucide-react';
import { YOUTUBE_CATEGORIES } from '../constants/backdrops';
import type { PrivacyStatus, ShortsPlan } from '../types/shorts';

interface UploadConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: ShortsPlan;
  videoSizeBytes: number;
  channelTitle: string;
  isUploading: boolean;
  uploadProgress: number;
  uploadError: string | null;
  uploadedResult: { videoId: string; shortsUrl: string; studioUrl: string } | null;
  onConfirmUpload: (opts: { privacyStatus: PrivacyStatus; madeForKids: boolean; categoryId: string }) => void;
}

export const UploadConfirmModal: React.FC<UploadConfirmModalProps> = ({
  isOpen,
  onClose,
  plan,
  videoSizeBytes,
  channelTitle,
  isUploading,
  uploadProgress,
  uploadError,
  uploadedResult,
  onConfirmUpload,
}) => {
  const [privacyStatus, setPrivacyStatus] = useState<PrivacyStatus>('unlisted');
  const [madeForKids, setMadeForKids] = useState(false);
  const [categoryId, setCategoryId] = useState(plan.categoryId || '22');

  if (!isOpen) return null;

  const sizeMb = (videoSizeBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#111318]">
              {uploadedResult ? 'YouTube-এ আপলোড সম্পন্ন' : 'YouTube আপলোড নিশ্চিত করুন'}
            </h2>
            <p className="mt-0.5 text-sm text-zinc-600">চ্যানেল: {channelTitle}</p>
          </div>
          {!isUploading && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="বন্ধ করুন"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {uploadedResult ? (
          <div className="mt-6">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold">আপনার শর্টস ভিডিও সফলভাবে আপলোড হয়েছে।</p>
                <p className="mt-0.5 text-emerald-800">YouTube প্রসেসিং শেষ হতে কয়েক মুহূর্ত লাগতে পারে।</p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <a
                href={uploadedResult.shortsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C]"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Shorts দেখুন</span>
              </a>
              <a
                href={uploadedResult.studioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
              >
                <span>YouTube Studio</span>
              </a>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-3 min-h-[44px] w-full rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-800 hover:bg-zinc-200"
            >
              বন্ধ করুন
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
              <p className="font-semibold text-[#111318]">{plan.title}</p>
              <p className="mt-1.5 line-clamp-3 text-zinc-600">{plan.description}</p>
              <p className="mt-2 text-xs text-zinc-500 tabular-nums">
                ফাইলের আকার {sizeMb} MB · {plan.hashtags.slice(0, 5).join(' ')}
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#111318]">প্রাইভেসি স্ট্যাটাস</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'private', label: 'Private' },
                    { id: 'unlisted', label: 'Unlisted' },
                    { id: 'public', label: 'Public' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isUploading}
                    onClick={() => setPrivacyStatus(item.id)}
                    className={`min-h-[42px] rounded-xl border text-sm font-semibold transition-colors ${
                      privacyStatus === item.id
                        ? 'border-[#111318] bg-[#111318] text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-zinc-500">
                প্রথমে Unlisted বা Private দিয়ে চেক করে পরে Public করা সবচেয়ে নিরাপদ।
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="yt-category" className="block text-sm font-semibold text-[#111318]">
                  ক্যাটাগরি
                </label>
                <select
                  id="yt-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={isUploading}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-[#111318]"
                >
                  {YOUTUBE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800">
                  <input
                    type="checkbox"
                    checked={madeForKids}
                    onChange={(e) => setMadeForKids(e.target.checked)}
                    disabled={isUploading}
                    className="h-4 w-4 accent-[#DC2626]"
                  />
                  <span>শিশুদের জন্য তৈরি</span>
                </label>
              </div>
            </div>

            {isUploading && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <div className="flex items-center justify-between text-sm font-semibold text-[#111318]">
                  <span>YouTube-এ আপলোড হচ্ছে...</span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className="h-full bg-[#DC2626] transition-transform duration-150 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.02, uploadProgress / 100)})` }}
                  />
                </div>
              </div>
            )}

            {uploadError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {uploadError}
              </p>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isUploading}
                className="min-h-[46px] flex-1 rounded-xl border border-zinc-300 bg-white text-sm font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => onConfirmUpload({ privacyStatus, madeForKids, categoryId })}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#DC2626] text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>{isUploading ? 'আপলোড হচ্ছে...' : 'আপলোড নিশ্চিত করুন'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
