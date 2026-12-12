import { AtSign, ExternalLink, PlayCircle } from 'lucide-react';

export const CREATOR_SOCIALS = {
  instagramUrl:
    'https://www.instagram.com/engkosjaya?bqrl=MXRwbXl1dHExZ2wzeA%3D%3D&utm_source=qr',
  instagramHandle: 'engkosjaya',
  tiktokUrl: 'http://www.tiktok.com/@engkosjayaaareal',
  tiktokHandle: '@engkosjayaaareal',
  youtubeUrl: 'https://www.youtube.com/channel/UCmp-0KHlDz20PCvrVATIPnQ/about',
  youtubeLabel: 'Abdul Kosim',
};

export function CreatorSignatureBlock() {
  return (
    <div className="mt-5 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-slate-800">
          Media Sosial Pembuat Website / Creator Social Media:
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={CREATOR_SOCIALS.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-violet-700"
          >
            <AtSign className="h-3 w-3 text-violet-600" />
            <span>IG: {CREATOR_SOCIALS.instagramHandle}</span>
            <ExternalLink className="h-2.5 w-2.5 text-slate-400 no-print" />
          </a>
          <a
            href={CREATOR_SOCIALS.tiktokUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-blue-700"
          >
            <AtSign className="h-3 w-3 text-blue-600" />
            <span>TikTok: {CREATOR_SOCIALS.tiktokHandle}</span>
            <ExternalLink className="h-2.5 w-2.5 text-slate-400 no-print" />
          </a>
          <a
            href={CREATOR_SOCIALS.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
          >
            <PlayCircle className="h-3 w-3 text-rose-600" />
            <span>YouTube: {CREATOR_SOCIALS.youtubeLabel}</span>
            <ExternalLink className="h-2.5 w-2.5 text-rose-400 no-print" />
          </a>
        </div>
      </div>

      {/* Handwritten-style signature of Abdul Kosim */}
      <div className="flex flex-col items-start sm:items-end shrink-0">
        <p className="text-[11px] text-slate-500">Pembuat Website & Tanda Tangan,</p>
        <svg
          viewBox="0 0 220 64"
          className="h-14 w-44 text-violet-700"
          fill="none"
          aria-label="Tanda Tangan Abdul Kosim"
        >
          <path
            d="M14 48 C22 14, 34 10, 38 44 M20 35 C28 32, 42 29, 52 33 C56 18, 54 45, 62 42 C68 40, 70 28, 76 32 C80 35, 76 44, 84 41 C92 38, 95 20, 97 16 C97 26, 94 42, 102 41 C110 40, 114 28, 120 33 C124 36, 121 43, 129 40 C138 37, 146 16, 149 12 C148 25, 146 42, 152 40 C158 38, 165 26, 174 20 C166 28, 158 34, 156 36 C164 36, 174 42, 184 38 C192 35, 198 30, 206 34"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 54 C68 50, 148 49, 204 53"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.6"
          />
        </svg>
        <p className="text-xs font-bold text-slate-900">Abdul Kosim</p>
        <p className="text-[10px] text-slate-500">Founder · Manajemen Kehidupan</p>
      </div>
    </div>
  );
}
