import { useCallback, useRef, useState } from 'react';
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
  const [focusedIndex, setFocusedIndex] = useState(
    TABS.findIndex((tab) => tab.id === activeTab)
  );
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Roving tabindex: only the focused tab is in the natural tab order.
  const tabIndex = (index: number) => (focusedIndex === index ? 0 : -1);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      let next = index;
      if (event.key === 'ArrowRight') {
        next = (index + 1) % TABS.length;
      } else if (event.key === 'ArrowLeft') {
        next = (index - 1 + TABS.length) % TABS.length;
      } else {
        return;
      }
      event.preventDefault();
      setFocusedIndex(next);
      tabRefs.current[next]?.focus();
    },
    []
  );

  return (
    <div
      className="segmented-control w-full sm:w-auto"
      role="tablist"
      aria-label={t.tabGroup}
    >
      {TABS.map((tab, index) => (
        <button
          ref={(el) => {
            tabRefs.current[index] = el;
          }}
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          tabIndex={tabIndex(index)}
          onClick={() => {
            onChange(tab.id);
            setFocusedIndex(index);
          }}
          onKeyDown={(event) => handleKeyDown(event, index)}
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
