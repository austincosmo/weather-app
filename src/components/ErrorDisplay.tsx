import type { Translations } from '../i18n/translations';

interface ErrorDisplayProps {
  message: string;
  onRetry?: () => void;
  t: Translations['errors'];
}

export const ErrorDisplay = ({ message, onRetry, t }: ErrorDisplayProps) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <div className="glass-card p-12 text-center max-w-md">
        <div className="text-6xl mb-6">⚠️</div>
        <h2 className="text-white text-2xl font-semibold mb-4">{t.retry}</h2>
        <p className="text-white/70 mb-6">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-semibold transition-all duration-300 hover:scale-105 backdrop-blur-sm"
          >
            {t.retry}
          </button>
        )}
      </div>
    </div>
  );
};
