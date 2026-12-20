import type { Translations } from '../../i18n/translations';

export type TabId = 'forecast' | 'past10' | 'history';

interface TabBarProps {
  activeTab: TabId;
  onChange: (tabId: TabId) => void;
  t: Translations['tabs'];
}

const TABS: { id: TabId; labelKey: keyof TabBarProps['t'] }[] = [
  { id: 'forecast', labelKey: 'forecast' },
  { id: 'past10', labelKey: 'past10Days' },
  { id: 'history', labelKey: 'history' },
];

export const TabBar = ({ activeTab, onChange, t }: TabBarProps) => {
  return (
    <div className="segmented-control w-full sm:w-auto" role="group" aria-label={t.tabGroup}>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          aria-pressed={activeTab === tab.id}
          className={`tab-btn min-w-0 flex-1 text-center transition-colors duration-200 ${
            activeTab === tab.id
              ? 'bg-white/30 text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
        >
          {t[tab.labelKey]}
        </button>
      ))}
    </div>
  );
};
