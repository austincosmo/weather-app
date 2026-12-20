import type { Translations } from '../i18n/translations';

interface LoadingProps {
  t: Translations['loading'];
}

export const Loading = ({ t }: LoadingProps) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6">
      <div className="glass-card w-full max-w-md p-8 text-center animate-fade-in">
        <div className="grid grid-cols-3 gap-4 mb-8">
          {/* Hero temperature skeleton */}
          <div className="col-span-2 h-16 bg-white/10 rounded-lg animate-pulse"></div>
          <div className="h-10 bg-white/10 rounded-lg animate-pulse"></div>
          <div className="col-span-3 h-4 bg-white/10 rounded-lg animate-pulse" style={{ width: '60%' }} />
          <div className="col-span-3 h-3 bg-white/10 rounded-lg animate-pulse" style={{ width: '40%' }} />
        </div>
        <h2 className="text-white text-xl font-semibold mb-2 animate-pulse">{t.title}</h2>
        <p className="text-white/70 animate-pulse">{t.subtitle}</p>
        <div className="mt-8 h-8 w-1/3 bg-white/10 rounded-full animate-pulse mx-auto" />
      </div>
    </div>
  );
};
