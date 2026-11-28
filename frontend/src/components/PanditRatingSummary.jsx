import React from 'react';
import { Star } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

export function PanditRatingSummary({ ratingAverage = 0, ratingCount = 0 }) {
  const { t } = useI18n();
  const average = Number(ratingAverage);
  const count = Number(ratingCount);

  if (!Number.isFinite(average) || !Number.isFinite(count) || count < 1) {
    return <span className="text-xs text-stone-600">{t.noRatingsYet}</span>;
  }

  const safeAverage = Math.max(0, Math.min(5, average));
  const safeCount = Math.floor(count);
  const accessibleLabel = t.ratingSummaryAria
    .replace('{rating}', safeAverage.toFixed(1))
    .replace('{count}', String(safeCount));

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-700">
      <span className="inline-flex items-center gap-0.5" role="img" aria-label={accessibleLabel}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-3.5 h-3.5 ${
              star <= Math.round(safeAverage)
                ? 'fill-amber-400 text-amber-500'
                : 'text-amber-500'
            }`}
            aria-hidden="true"
          />
        ))}
      </span>
      <span className="font-semibold tabular-nums text-red-950">
        {safeAverage.toFixed(1)}
      </span>
      <span className="tabular-nums">
        ({safeCount}{' '}
        {safeCount === 1 ? t.ratingCountSingular : t.ratingCountLabel})
      </span>
    </span>
  );
}
