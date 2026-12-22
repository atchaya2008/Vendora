import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { LanguageCode } from '../i18n/translations';

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { language, setLanguage, languages } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-border bg-white px-2.5 py-1.5 text-xs font-medium text-forest">
      <Globe className="h-3.5 w-3.5 text-emerald-brand shrink-0" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        aria-label="Select language"
        className="bg-transparent text-xs font-semibold text-forest focus:outline-none cursor-pointer pr-1"
      >
        {languages.map((l) => (
          <option key={l.code} value={l.code}>
            {compact ? l.nativeName : `${l.nativeName} (${l.name})`}
          </option>
        ))}
      </select>
    </div>
  );
};
