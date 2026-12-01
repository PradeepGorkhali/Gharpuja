import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, RotateCw } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { getRitualCategoryLabel, RITUAL_CATEGORIES } from '../lib/ritualCategories.js';

export function KarmakandaView() {
  const { lang, t } = useI18n();
  const [articles, setArticles] = useState([]);
  const [section, setSection] = useState('all');
  const [category, setCategory] = useState('all');
  const [selectedArticleId, setSelectedArticleId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    apiRequest('/api/karmakanda')
      .then((result) => {
        if (active) setArticles(Array.isArray(result?.articles) ? result.articles : []);
      })
      .catch((error) => {
        console.error('Could not load karmakanda articles:', error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryCount]);

  const filteredArticles = useMemo(
    () => articles.filter((article) => (
      (section === 'all' || article.ritualSection === section) &&
      (category === 'all' || article.ritualCategory === category)
    )),
    [articles, category, section]
  );
  const visibleCategories = section === 'all' ? [] : RITUAL_CATEGORIES[section].categories;

  return (
    <section className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-6 sm:py-10">
      <header className="mb-6 sm:mb-8">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800">
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          {t.karmakandaTitle}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-red-950 mt-2">
          {t.karmakandaTitle}
        </h1>
        <p className="text-sm sm:text-base text-stone-700 mt-2 max-w-2xl">{t.karmakandaIntro}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2 pb-2 mb-3" role="group" aria-label={t.karmakandaSection}>
        {[
          { id: 'all', label: t.blogAllCategories },
          ...Object.entries(RITUAL_CATEGORIES).map(([id, item]) => ({
            id,
            label: item.label[lang],
          })),
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={section === item.id}
            onClick={() => {
              setSection(item.id);
              setCategory('all');
            }}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap min-h-[40px] ${
              section === item.id
                ? 'bg-red-800 border-red-800 text-amber-50'
                : 'bg-white border-amber-300 text-red-950 hover:bg-amber-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visibleCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pb-4" role="group" aria-label={t.karmakandaCategory}>
          <button
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
              category === 'all'
                ? 'bg-amber-200 border-amber-400 text-red-950'
                : 'bg-white border-amber-200 text-stone-700 hover:bg-amber-50'
            }`}
          >
            {t.blogAllCategories}
          </button>
          {visibleCategories.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                category === item.id
                  ? 'bg-amber-200 border-amber-400 text-red-950'
                  : 'bg-white border-amber-200 text-stone-700 hover:bg-amber-50'
              }`}
            >
              {item.label[lang]}
            </button>
          ))}
        </div>
      )}

      {loading && articles.length === 0 ? (
        <div className="bg-white border-2 border-amber-200 rounded-2xl p-8 text-center text-sm text-stone-600">
          <RotateCw className="w-4 h-4 inline animate-spin mr-2" aria-hidden="true" />
          {t.blogLoading}
        </div>
      ) : loadError ? (
        <div className="bg-white border-2 border-amber-200 rounded-2xl p-8 text-center">
          <p className="text-sm text-red-900">{t.blogLoadFailed}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-4 px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[42px]"
          >
            {t.blogRetry}
          </button>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="bg-white border-2 border-amber-200 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.blogNoArticles}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArticles.map((article) => {
            const expanded = selectedArticleId === article._id;
            return (
              <article
                key={article._id}
                className="bg-white border-2 border-amber-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <img
                  src={article.coverImage}
                  alt={article.title}
                  className="w-full h-48 sm:h-56 object-cover bg-amber-50"
                  loading="lazy"
                />
                <div className="p-5 sm:p-6 flex flex-col gap-3 grow">
                  <p className="text-xs font-semibold text-amber-800">
                    {RITUAL_CATEGORIES[article.ritualSection].label[lang]} ·{' '}
                    {getRitualCategoryLabel(article.ritualSection, article.ritualCategory, lang)}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-red-950">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setSelectedArticleId(expanded ? null : article._id)}
                      className="text-left hover:text-red-800 focus-visible:outline-2 focus-visible:outline-red-800 rounded"
                    >
                      {article.title}
                    </button>
                  </h2>
                  <p className="text-sm text-stone-700 leading-relaxed">{article.excerpt}</p>
                  {expanded && (
                    <div className="text-sm text-stone-800 leading-relaxed whitespace-pre-wrap border-t border-amber-100 pt-4">
                      {article.content}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setSelectedArticleId(expanded ? null : article._id)}
                    className="self-start mt-auto text-xs font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 min-h-[36px]"
                  >
                    {expanded ? t.blogReadLess : t.blogReadMore}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
