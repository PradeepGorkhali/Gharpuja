import React, { useEffect, useState } from 'react';
import { Activity, Eye, MapPin, RefreshCw, Users } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';

const PAGE_LABEL_KEYS = {
  map: 'analyticsPageMap',
  directory: 'analyticsPageDirectory',
  horoscope: 'analyticsPageHoroscope',
  blog: 'analyticsPageBlog',
  bookings: 'analyticsPageBookings',
  'pandit-portal': 'analyticsPagePanditPortal',
};

function getLocationLabel(location, unavailableLabel) {
  return [location.city, location.region, location.country].filter(Boolean).join(', ') || unavailableLabel;
}

function formatLastSeen(value, lang) {
  return new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function AdminAnalyticsPanel() {
  const { lang, t } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadAnalytics = async () => {
      try {
        const result = await apiRequest('/api/admin/analytics', { authRequired: true });
        if (active) {
          setData(result);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError.message || t.analyticsLoadFailed);
      } finally {
        if (active) setLoading(false);
      }
    };

    setLoading(true);
    void loadAnalytics();
    const intervalId = window.setInterval(loadAnalytics, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [refreshKey, t.analyticsLoadFailed]);

  const metrics = data?.metrics;
  const metricCards = [
    {
      title: t.analyticsActiveVisitors,
      icon: Activity,
      visitors: metrics?.activeVisitors ?? 0,
      pageViews: null,
    },
    {
      title: t.analyticsLast24Hours,
      icon: Eye,
      visitors: metrics?.last24Hours?.visitors ?? 0,
      pageViews: metrics?.last24Hours?.pageViews ?? 0,
    },
    {
      title: t.analyticsLast7Days,
      icon: Users,
      visitors: metrics?.last7Days?.visitors ?? 0,
      pageViews: metrics?.last7Days?.pageViews ?? 0,
    },
    {
      title: t.analyticsLast30Days,
      icon: Users,
      visitors: metrics?.last30Days?.visitors ?? 0,
      pageViews: metrics?.last30Days?.pageViews ?? 0,
    },
  ];

  if (loading && !data) {
    return (
      <div className="rounded-2xl border-2 border-amber-300 bg-white p-8 text-center text-sm text-stone-600">
        {t.analyticsLoading}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-amber-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-red-950">
            {t.analyticsTitle}
          </h2>
          <p className="mt-1 text-sm text-stone-600">{t.analyticsDescription}</p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-amber-400 px-3 py-2 text-sm font-semibold text-red-950 hover:bg-amber-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t.analyticsRefresh}
        </button>
      </div>

      <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-stone-700">
        {t.analyticsPrivacyNotice}
      </p>

      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
          {!data && (
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="ml-3 font-semibold underline"
            >
              {t.analyticsRetry}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map(({ title, icon: Icon, visitors, pageViews }) => (
          <article key={title} className="rounded-2xl border-2 border-amber-300 bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <Icon className="h-4 w-4 text-red-800" aria-hidden="true" />
              {title}
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-red-950">{visitors}</p>
            <p className="mt-1 text-xs text-stone-600">
              {pageViews === null
                ? t.analyticsLiveCount
                : `${pageViews} ${t.analyticsPageViews}`}
            </p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border-2 border-amber-300 bg-white p-4 sm:p-5">
        <h3 className="flex items-center gap-2 font-semibold text-red-950">
          <Activity className="h-4 w-4" aria-hidden="true" />
          {t.analyticsLiveVisitors}
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-amber-200 text-xs text-stone-600">
              <tr>
                <th className="px-2 py-2 font-semibold">{t.analyticsVisitor}</th>
                <th className="px-2 py-2 font-semibold">{t.analyticsPage}</th>
                <th className="px-2 py-2 font-semibold">{t.analyticsLocation}</th>
                <th className="px-2 py-2 font-semibold">{t.analyticsLastSeen}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.activeVisitors || []).map((visitor, index) => (
                <tr
                  key={`${visitor.visitorId}-${visitor.lastSeenAt}-${index}`}
                  className="border-b border-amber-100 last:border-0"
                >
                  <td className="px-2 py-3 font-mono text-xs text-stone-700">
                    ···{visitor.visitorId}
                  </td>
                  <td className="px-2 py-3 text-stone-800">
                    {t[PAGE_LABEL_KEYS[visitor.page]] || visitor.page}
                  </td>
                  <td className="px-2 py-3 text-stone-800">
                    {getLocationLabel(visitor, t.analyticsLocationUnavailable)}
                  </td>
                  <td className="px-2 py-3 text-xs text-stone-600">
                    {formatLastSeen(visitor.lastSeenAt, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.activeVisitors?.length === 0 && (
            <p className="py-6 text-center text-sm text-stone-600">
              {t.analyticsNoLiveVisitors}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border-2 border-amber-300 bg-white p-4 sm:p-5">
          <h3 className="font-semibold text-red-950">{t.analyticsPopularPages}</h3>
          <div className="mt-3 space-y-2">
            {(data?.topPages || []).map((page) => (
              <div key={page.page} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-stone-800">
                  {t[PAGE_LABEL_KEYS[page.page]] || page.page}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-stone-600">
                  {page.pageViews} {t.analyticsPageViews} · {page.visitors} {t.analyticsVisitors}
                </span>
              </div>
            ))}
            {data?.topPages?.length === 0 && (
              <p className="py-4 text-sm text-stone-600">{t.analyticsNoData}</p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border-2 border-amber-300 bg-white p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-semibold text-red-950">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {t.analyticsTopLocations}
          </h3>
          <div className="mt-3 space-y-2">
            {(data?.topLocations || []).map((location, index) => (
              <div
                key={`${location.city}-${location.region}-${location.country}-${index}`}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="text-stone-800">
                  {getLocationLabel(location, t.analyticsLocationUnavailable)}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-stone-600">
                  {location.visitors} {t.analyticsVisitors}
                </span>
              </div>
            ))}
            {data?.topLocations?.length === 0 && (
              <p className="py-4 text-sm text-stone-600">{t.analyticsNoLocationData}</p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
