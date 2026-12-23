import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { LanguageCode } from '../i18n/translations';

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { language, setLanguage, languages } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-border dark:border-white/15 bg-white dark:bg-forest-light px-2.5 py-1.5 text-xs font-medium text-forest dark:text-white transition-colors">
      <Globe className="h-3.5 w-3.5 text-emerald-brand shrink-0" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        aria-label="Select language"
        className="bg-transparent text-xs font-semibold text-forest dark:text-white focus:outline-none cursor-pointer pr-1"
      >
        {languages.map((l) => (
          <option key={l.code} value={l.code} className="bg-white dark:bg-forest text-forest dark:text-white">
            {compact ? l.nativeName : `${l.nativeName} (${l.name})`}
          </option>
        ))}
      </select>
    </div>
  );
};
