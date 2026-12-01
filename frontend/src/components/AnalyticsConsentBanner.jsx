import React from 'react';
import { useI18n } from '../lib/i18n.jsx';

export function AnalyticsConsentBanner({ open, onAllow, onDecline, message }) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <section
      role="dialog"
      aria-label={t.analyticsConsentTitle}
      className="fixed bottom-4 left-3 right-3 z-[70] mx-auto max-w-2xl rounded-2xl border-2 border-amber-300 bg-[#fff8f1] p-4 shadow-xl sm:left-auto sm:right-5 sm:p-5"
    >
      <h2 className="font-display text-lg font-semibold text-red-950">
        {t.analyticsConsentTitle}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-stone-700">
        {t.analyticsConsentDescription}
      </p>
      {message && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-800">
          {message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAllow}
          className="min-h-[40px] rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-amber-50 hover:bg-red-900"
        >
          {t.analyticsAllow}
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="min-h-[40px] rounded-lg border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-red-950 hover:bg-amber-50"
        >
          {t.analyticsDecline}
        </button>
      </div>
    </section>
  );
}
