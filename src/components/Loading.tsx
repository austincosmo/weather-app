import type { Translations } from '../i18n/translations';

interface LoadingProps {
  t: Translations['loading'];
}

export const Loading = ({ t }: LoadingProps) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <div className="glass-card p-12 text-center">
        <div className="relative w-24 h-24 mx-auto mb-6">
          <div className="absolute inset-0 border-8 border-white/20 rounded-full"></div>
          <div className="absolute inset-0 border-8 border-white border-t-transparent rounded-full animate-spin"></div>
        </div>
        <h2 className="text-white text-2xl font-semibold mb-2">{t.title}</h2>
        <p className="text-white/70">{t.subtitle}</p>
      </div>
    </div>
  );
};
