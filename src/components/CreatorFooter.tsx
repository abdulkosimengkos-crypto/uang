import { AtSign, ExternalLink, Heart, PlayCircle, ShoppingBag, UtensilsCrossed } from 'lucide-react';

interface CreatorFooterProps {
  className?: string;
}

export function CreatorFooter({ className = '' }: CreatorFooterProps) {
  return (
    <footer
      className={`rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm ${className}`.trim()}
    >
      {/* Top Row: Creator Attribution & Personal Socials */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-700">
        <div className="space-y-0.5">
          <p className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 text-rose-500 shrink-0" />
            <span>Dibuat oleh Abdul Kosim</span>
          </p>
          <p className="text-slate-600">
            Jangan lupa follow dan subscribe karena saya bagikan secara gratis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://www.instagram.com/engkosjaya?bqrl=MXRwbXl1dHExZ2wzeA%3D%3D&utm_source=qr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 transition-colors"
          >
            <AtSign className="h-3.5 w-3.5 text-violet-600" />
            <span>Instagram: engkosjaya</span>
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>

          <a
            href="http://www.tiktok.com/@engkosjayaaareal"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
          >
            <AtSign className="h-3.5 w-3.5 text-blue-600" />
            <span>TikTok: @engkosjayaaareal</span>
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>

          <a
            href="https://www.youtube.com/channel/UCmp-0KHlDz20PCvrVATIPnQ/about"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <PlayCircle className="h-3.5 w-3.5 text-rose-600" />
            <span>YouTube: Abdul Kosim</span>
            <ExternalLink className="h-3 w-3 text-rose-400" />
          </a>
        </div>
      </div>

      {/* Separated Bottom Row (with dividing line): Bluekosstore & Bluekosfood Promotion */}
      <div className="mt-3.5 pt-3.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <ShoppingBag className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <UtensilsCrossed className="h-3.5 w-3.5 text-orange-600 shrink-0" />
            <span>
              Jangan lupa beli produk kami di <strong>Bluekosstore</strong> dan makanan di{' '}
              <strong>Bluekosfood</strong>!
            </span>
          </span>
        </div>

        <a
          href="https://www.instagram.com/bluekosstore_official?fqnt=MXdvOXF3bzc4anh1ZA%3D%3D&utm_source=qr"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 font-semibold text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
        >
          <AtSign className="h-3.5 w-3.5 text-blue-600" />
          <span>Cek Instagram: @bluekosstore_official</span>
          <ExternalLink className="h-3 w-3 text-blue-500" />
        </a>
      </div>
    </footer>
  );
}
