import React, { useEffect, useMemo, useState } from 'react';
import { Ban, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import {
  adToBs,
  canStepBsMonth,
  formatBsDateOnly,
  getBsMonthGrid,
  getBsMonthYearLabel,
  stepBsMonth,
  toNepaliDigits,
} from '../lib/bsDate.js';
import { getWeekdayLabels, useI18n } from '../lib/i18n.jsx';

export function NepaliCalendarPicker({
  selectedAdDate,
  minAdDate,
  blockedMap = {},
  onSelectAdDate,
}) {
  const { lang, t } = useI18n();
  const todayBs = useMemo(() => adToBs(minAdDate) || { bsYear: 2083, bsMonth: 8, bsDay: 1 }, [minAdDate]);
  const selectedBs = useMemo(() => adToBs(selectedAdDate) || todayBs, [selectedAdDate, todayBs]);

  const [viewBsYear, setViewBsYear] = useState(selectedBs.bsYear);
  const [viewBsMonth, setViewBsMonth] = useState(selectedBs.bsMonth);

  useEffect(() => {
    if (selectedBs) {
      setViewBsYear(selectedBs.bsYear);
      setViewBsMonth(selectedBs.bsMonth);
    }
  }, [selectedBs?.bsYear, selectedBs?.bsMonth]);

  const weekdayLabels = useMemo(() => getWeekdayLabels(lang), [lang]);
  const grid = useMemo(
    () => getBsMonthGrid(viewBsYear, viewBsMonth),
    [viewBsYear, viewBsMonth]
  );

  const canGoPrev = canStepBsMonth(viewBsYear, viewBsMonth, -1);
  const canGoNext = canStepBsMonth(viewBsYear, viewBsMonth, 1);

  return (
    <div className="bg-[#FFF8EB]/70 border border-amber-300 rounded-2xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-display font-bold text-red-950 truncate">
            {getBsMonthYearLabel(viewBsYear, viewBsMonth, lang)}
          </p>
          {grid.adSpanLabel && (
            <p className="text-[11px] font-mono text-stone-600">{grid.adSpanLabel}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setViewBsYear(todayBs.bsYear);
              setViewBsMonth(todayBs.bsMonth);
              onSelectAdDate(minAdDate);
            }}
            className="px-2.5 py-1.5 text-[11px] font-semibold text-red-950 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg min-h-[34px]"
          >
            {t.todayWord}
          </button>
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => {
              const next = stepBsMonth(viewBsYear, viewBsMonth, -1);
              setViewBsYear(next.bsYear);
              setViewBsMonth(next.bsMonth);
            }}
            aria-label={t.prevMonth}
            className="w-8 h-8 flex items-center justify-center bg-white hover:bg-amber-50 border border-amber-300 rounded-lg text-red-950 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => {
              const next = stepBsMonth(viewBsYear, viewBsMonth, 1);
              setViewBsYear(next.bsYear);
              setViewBsMonth(next.bsMonth);
            }}
            aria-label={t.nextMonth}
            className="w-8 h-8 flex items-center justify-center bg-white hover:bg-amber-50 border border-amber-300 rounded-lg text-red-950 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdayLabels.map((wd) => (
          <div key={wd} className="py-1 text-[10px] font-semibold text-red-900/80">
            {wd}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {grid.cells.map((cell, idx) => {
          if (!cell.bsDay || !cell.adDateStr) {
            return <div key={`bs-empty-${idx}`} className="h-10 rounded-lg bg-stone-50/40" />;
          }

          const isPast = Boolean(minAdDate && cell.adDateStr < minAdDate);
          const isSelected = cell.adDateStr === selectedAdDate;
          const isToday = cell.adDateStr === minAdDate;
          const block = blockedMap[cell.adDateStr];
          const isFullBlocked = Boolean(block?.blockAllDay);
          const isPartial = !isFullBlocked && Boolean(block?.blockedSlots?.length);

          let cellStyle = 'bg-white border-amber-200 text-red-950 hover:bg-amber-50';
          if (isPast) {
            cellStyle = 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed';
          } else if (isFullBlocked) {
            cellStyle = 'bg-red-100 border-red-300 text-red-900';
          } else if (isPartial) {
            cellStyle = 'bg-amber-100 border-amber-400 text-red-950';
          }

          return (
            <button
              key={cell.bsDateStr}
              type="button"
              disabled={isPast}
              onClick={() => onSelectAdDate(cell.adDateStr)}
              aria-pressed={isSelected}
              title={`${formatBsDateOnly(cell.adDateStr, lang)} (${cell.adDateStr})`}
              className={`h-10 px-1 rounded-lg border flex flex-col items-center justify-center relative transition-colors ${cellStyle} ${
                isSelected
                  ? 'ring-2 ring-red-800 border-red-800 font-bold bg-amber-200/70'
                  : isToday
                  ? 'border-red-600'
                  : ''
              }`}
            >
              <span className="text-xs leading-none tabular-nums font-semibold">
                {lang === 'ne' ? toNepaliDigits(cell.bsDay) : cell.bsDay}
              </span>
              <span className="text-[9px] font-mono leading-none text-stone-500 mt-0.5 tabular-nums">
                {cell.adDay}
              </span>
              {!isPast && isFullBlocked && (
                <Ban className="w-2.5 h-2.5 text-red-700 absolute top-0.5 right-0.5" aria-hidden="true" />
              )}
              {!isPast && isPartial && (
                <Clock className="w-2.5 h-2.5 text-amber-800 absolute top-0.5 right-0.5" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-1 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-red-950">
          {formatBsDateOnly(selectedAdDate, lang)}
        </span>
        <span className="font-mono text-stone-600 tabular-nums">
          AD: {selectedAdDate}
        </span>
      </div>
    </div>
  );
}
