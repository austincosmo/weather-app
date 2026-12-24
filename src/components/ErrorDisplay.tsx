import type { Translations } from '../i18n/translations';

interface ErrorDisplayProps {
  message: string;
  onRetry?: () => void;
  /** Disables the retry button while a refetch is already in flight. */
  disabled?: boolean;
  t: Translations['errors'];
}

export const ErrorDisplay = ({ message, onRetry, t, disabled }: ErrorDisplayProps) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6">
      <div className="glass-card p-8 sm:p-12 text-center max-w-md animate-fade-in">
        <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3" />
          </svg>
        </div>
        <h2 className="text-white text-2xl font-semibold mb-4">{t.retry}</h2>
        <p className="text-white/70 mb-8">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            disabled={disabled}
            aria-busy={disabled || undefined}
            className="px-6 py-3 bg-white/20 text-white rounded-2xl font-medium backdrop-blur-sm transition-colors duration-200 hover:bg-white/30 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t.retry}
          </button>
        )}
      </div>
    </div>
  );
};
