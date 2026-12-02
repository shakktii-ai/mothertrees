'use client';

import { useState } from 'react';
import { Languages } from 'lucide-react';
import { useLang } from '@/i18n/LanguageContext';

export default function TranslateButton({ text }) {
  const { lang, t } = useLang();
  const [translated, setTranslated] = useState('');
  const [showTranslated, setShowTranslated] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!text) return null;

  const handleToggle = async () => {
    if (showTranslated) {
      setShowTranslated(false);
      return;
    }
    if (translated) {
      setShowTranslated(true);
      return;
    }
    setLoading(true);
    try {
      const target = lang === 'mr' ? 'mr' : 'mr';
      const source = 'en';
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, source, target }),
      });
      const data = await res.json();
      setTranslated(data.translatedText || text);
      setShowTranslated(true);
    } catch {
      setTranslated(text);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1">
      <p className="text-sm text-slate-800">{showTranslated ? translated : text}</p>
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 hover:underline"
      >
        <Languages className="h-3.5 w-3.5" />
        {loading
          ? t.common.loading
          : showTranslated
          ? t.common.originalText
          : t.common.translateNote}
      </button>
    </div>
  );
}
