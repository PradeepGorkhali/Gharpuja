import React, { useMemo, useState } from 'react';
import { Calendar, MapPin, Phone, Search } from 'lucide-react';
import { RITUAL_SERVICES } from '../constants.js';
import { calculateDistanceKm, formatDistance } from '../lib/geo.js';
import { translateService, useI18n } from '../lib/i18n.jsx';
import { PanditAvatar } from './PanditAvatar.jsx';
import { PanditRatingSummary } from './PanditRatingSummary.jsx';

export function PanditListView({
  pandits,
  userLocation,
  hasUserGps,
  onViewOnMap,
  onBookSlot,
  onGoToPanditPortal,
}) {
  const { lang, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState('all');
  const [maxDistanceKm, setMaxDistanceKm] = useState(null);

  const enrichedPandits = useMemo(() => {
    return pandits
      .map((p) => ({
        pandit: p,
        distanceKm: calculateDistanceKm(
          userLocation.lat,
          userLocation.lng,
          p.lat,
          p.lng
        ),
      }))
      .filter(({ pandit, distanceKm }) => {
        if (maxDistanceKm !== null && distanceKm > maxDistanceKm) return false;
        if (
          selectedService !== 'all' &&
          !pandit.services.some(
            (s) => s.toLowerCase() === selectedService.toLowerCase()
          )
        ) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const matchName = pandit.fullName.toLowerCase().includes(q);
          const matchAddress = pandit.address.toLowerCase().includes(q);
          const matchSvc = pandit.services.some((s) => s.toLowerCase().includes(q));
          return matchName || matchAddress || matchSvc;
        }
        return true;
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [pandits, userLocation, maxDistanceKm, selectedService, searchQuery]);

  return (
    <section className="max-w-7xl mx-auto w-full min-w-0 px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 text-balance">
            {t.directoryTitle}
          </h1>
          <p className="text-xs sm:text-sm text-stone-700 mt-1">
            {t.directorySubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToPanditPortal}
          className="text-xs font-semibold text-stone-900 hover:text-red-800 underline underline-offset-4 self-start sm:self-auto whitespace-nowrap min-h-[36px] inline-flex items-center"
        >
          {t.areYouPanditCta}
        </button>
      </div>

      <div className="w-full min-w-0 bg-[#FFF8EB] border-2 border-amber-300 rounded-2xl p-3 sm:p-4 space-y-3 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 min-w-0">
          <div className="relative min-w-0">
            <Search
              className="w-4 h-4 text-red-800/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPanditsPlaceholder}
              className="w-full min-w-0 pl-10 pr-4 py-2.5 bg-white border border-amber-300 rounded-xl text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-800 min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-3 md:inline-flex items-center gap-1 p-1 bg-amber-200/60 border border-amber-300 rounded-xl w-full md:w-auto">
            {[
              { label: t.allAreas, value: null },
              { label: t.within5Km, value: 5 },
              { label: t.within15Km, value: 15 },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setMaxDistanceKm(opt.value)}
                className={`px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[38px] text-center truncate ${
                  maxDistanceKm === opt.value
                    ? 'bg-red-800 text-amber-50 shadow-sm'
                    : 'text-red-950 hover:bg-amber-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full min-w-0 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedService('all')}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
              selectedService === 'all'
                ? 'bg-red-800 border-red-800 text-amber-50'
                : 'bg-white border-amber-300 text-red-950 hover:bg-amber-100/70'
            }`}
          >
            {t.allPujasRituals}
          </button>
          {RITUAL_SERVICES.map((svc) => (
            <button
              key={svc}
              type="button"
              onClick={() => setSelectedService(svc)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                selectedService === svc
                  ? 'bg-red-800 border-red-800 text-amber-50'
                  : 'bg-white border-amber-300 text-red-950 hover:bg-amber-100/70'
              }`}
            >
              {translateService(svc, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-stone-700 px-0.5">
        <span className="font-medium tabular-nums">
          {enrichedPandits.length}{' '}
          {enrichedPandits.length === 1 ? t.panditSingular : t.panditsPlural} {t.availableWord}
        </span>
        {(searchQuery.trim() || selectedService !== 'all' || maxDistanceKm !== null) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedService('all');
              setMaxDistanceKm(null);
            }}
            className="font-semibold text-red-800 hover:underline min-h-[32px]"
          >
            {t.resetFilters}
          </button>
        )}
      </div>

      {enrichedPandits.length === 0 ? (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 sm:p-8 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-red-950">
            {t.noMatchingPandits}
          </h2>
          <p className="text-sm text-stone-700 max-w-md mx-auto">
            {pandits.length === 0 ? t.noPanditsPublishedDesc : t.expandFiltersDesc}
          </p>
          {pandits.length === 0 && (
            <button
              type="button"
              onClick={onGoToPanditPortal}
              className="w-full sm:w-auto px-5 py-2.5 bg-red-800 text-amber-50 text-sm font-semibold rounded-xl hover:bg-red-900 min-h-[44px]"
            >
              {t.registerAsPandit}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 min-w-0">
          {enrichedPandits.map(({ pandit, distanceKm }) => (
            <article
              key={pandit.uid}
              className="min-w-0 bg-white border-2 border-amber-300/90 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-red-500 transition-colors shadow-xs"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <PanditAvatar
                      pandit={pandit}
                      sizeClass="w-11 h-11 border-2 border-amber-300 shadow-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-red-800 font-semibold mb-0.5">
                        <span>{t.shubhAvailable}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          role="img"
                          aria-label={pandit.gpsEnabled ? t.liveGps : t.listed}
                          title={pandit.gpsEnabled ? t.liveGps : t.listed}
                          className="relative inline-flex h-2.5 w-2.5 shrink-0"
                        >
                          {pandit.gpsEnabled && (
                            <span
                              aria-hidden="true"
                              className="pandit-circle-ripple absolute inset-0 rounded-full bg-emerald-500"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                              pandit.gpsEnabled ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-semibold text-red-950 truncate">
                        {pandit.fullName}
                      </h2>
                      <div className="mt-1">
                        <PanditRatingSummary
                          ratingAverage={pandit.ratingAverage}
                          ratingCount={pandit.ratingCount}
                        />
                      </div>
                    </div>
                  </div>
                  {hasUserGps && (
                    <span className="text-xs font-mono font-semibold text-red-950 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md tabular-nums shrink-0">
                      {formatDistance(distanceKm)}
                    </span>
                  )}
                </div>

                <p className="text-xs text-stone-700 flex items-start gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-red-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="line-clamp-2 break-words">{pandit.address}</span>
                </p>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-red-900/80 mb-1">
                    {t.sacredServicesShort}
                  </p>
                  <p className="text-xs text-stone-800 leading-relaxed line-clamp-2 break-words">
                    {pandit.services.map((s) => translateService(s, lang)).join(' · ')}
                  </p>
                </div>

                <p className="text-xs font-mono tabular-nums text-red-950 font-medium break-all">
                  {t.phoneLabel}: {pandit.phone}
                </p>
              </div>

              <div className="pt-3 border-t border-amber-200 grid grid-cols-2 gap-2">
                <a
                  href={`tel:${pandit.phone.replace(/[^0-9+]/g, '')}`}
                  className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 bg-amber-400 border border-amber-500 rounded-xl text-xs font-semibold text-red-950 hover:bg-amber-500 min-h-[44px]"
                >
                  <Phone className="w-3.5 h-3.5 text-red-900 shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums break-all">{pandit.phone}</span>
                </a>

                <button
                  type="button"
                  onClick={() => onBookSlot(pandit)}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[44px] whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.bookSlot}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onViewOnMap(pandit)}
                  className="col-span-2 text-xs font-semibold text-red-800 hover:text-red-950 py-2 min-h-[40px] transition-colors"
                >
                  {t.showOnLiveMap}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
