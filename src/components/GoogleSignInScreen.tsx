import React, { useState } from 'react';
import { Film } from 'lucide-react';
import { HERO_CREATOR_IMAGE } from '../constants/backdrops';
import { PWAInstallButton } from './PWAInstallButton';

interface GoogleSignInScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const GoogleSignInScreen: React.FC<GoogleSignInScreenProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111318] flex flex-col">
      <header className="w-full border-b border-zinc-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <span className="text-lg font-extrabold tracking-tight text-[#111318] whitespace-nowrap shrink-0">
            ShortsPilot
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-10 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm font-semibold text-[#DC2626]">YouTube Shorts AI Studio</p>
            <h1 className="mt-3 max-w-xl text-balance text-3xl font-bold leading-[1.18] tracking-tight text-[#111318] sm:text-5xl">
              স্ক্রিপ্ট, ভয়েসওভার ও শর্টস ভিডিও তৈরি করে সরাসরি ইউটিউবে আপলোড করুন
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600">
              একটি বিষয় লিখলেই এজেন্ট আপনার জন্য 9:16 ভার্টিক্যাল ভিডিওর স্ক্রিপ্ট, এআই ভয়েসওভার,
              টাইটেল, ডেসক্রিপশন ও হ্যাশট্যাগ তৈরি করে। আপনার অনুমতি নিয়ে সরাসরি আপনার YouTube
              চ্যানেলে আপলোড করতে Google অ্যাকাউন্ট সংযুক্ত করুন।
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button w-full sm:w-auto"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" className="block h-full w-full">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="whitespace-nowrap">
                    {isSigningIn ? 'সংযুক্ত হচ্ছে...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>

            {notice && (
              <p role="alert" className="mt-4 max-w-lg rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {notice}
              </p>
            )}

            <div className="mt-10 grid grid-cols-1 gap-6 border-t border-zinc-200 pt-7 sm:grid-cols-3">
              <div>
                <p className="text-sm font-semibold text-[#111318]">01. স্ক্রিপ্ট ও SEO</p>
                <p className="mt-1 text-sm text-zinc-600">টাইটেল, ডেসক্রিপশন, হ্যাশট্যাগ ও দৃশ্য পরিকল্পনা।</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#111318]">02. ভয়েস ও 9:16 ভিডিও</p>
                <p className="mt-1 text-sm text-zinc-600">এআই ভয়েসওভার ও সাবটাইটেলসহ ভার্টিক্যাল ভিডিও তৈরি।</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#111318]">03. YouTube আপলোড</p>
                <p className="mt-1 text-sm text-zinc-600">অনুমতি নিয়ে চ্যানেলের তথ্য ও সরাসরি ভিডিও আপলোড।</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative mx-auto aspect-[9/16] max-h-[540px] w-full max-w-[320px] overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-900 shadow-sm lg:h-full lg:max-h-[580px] lg:max-w-none">
              {!imgError ? (
                <img
                  src={HERO_CREATOR_IMAGE}
                  alt="YouTube Shorts creator studio setup"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 p-6 text-center text-zinc-200">
                  <Film className="h-12 w-12 text-zinc-400" />
                  <p className="mt-3 text-sm font-medium">9:16 Vertical Shorts Studio</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <p className="text-xs font-medium text-white/80">9:16 Shorts · বাংলা ও English</p>
                <p className="mt-1.5 text-lg font-bold leading-snug">
                  আইডিয়া থেকে সরাসরি চ্যানেলে পাবলিশ
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
