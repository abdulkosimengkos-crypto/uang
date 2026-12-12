import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className = '' }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div
      role="group"
      aria-label="Pilih Tema Tampilan / Choose Theme Mode"
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 ${className}`.trim()}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={!isDark}
        title="Mode Terang / Light Mode"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          !isDark
            ? 'bg-white text-orange-600 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Terang' : 'Mode Terang'}</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={isDark}
        title="Mode Gelap / Dark Mode"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
          isDark
            ? 'bg-violet-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Gelap' : 'Mode Gelap'}</span>
      </button>
    </div>
  );
}
