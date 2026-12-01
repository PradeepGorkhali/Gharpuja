import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, RotateCw } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';

export function BlogView() {
  const { lang, t } = useI18n();
  const [posts, setPosts] = useState([]);
  const [audience, setAudience] = useState('all');
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);

    apiRequest('/api/blogs', { sameOrigin: true })
      .then((result) => {
        if (!active) return;
        setPosts(Array.isArray(result?.posts) ? result.posts : []);
      })
      .catch((error) => {
        console.error('Could not load blog posts:', error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  const filteredPosts = useMemo(
    () => (audience === 'all' ? posts : posts.filter((post) => post.audience === audience)),
    [audience, posts]
  );
  const categories = [
    { id: 'all', label: t.blogAllCategories },
    { id: 'pandits', label: t.blogPanditCategory },
    { id: 'users', label: t.blogUserCategory },
  ];

  return (
    <section className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-6 sm:py-10">
      <header className="mb-6 sm:mb-8">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800">
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          {t.blogTitle}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-red-950 mt-2">
          {t.blogTitle}
        </h1>
        <p className="text-sm sm:text-base text-stone-700 mt-2 max-w-2xl">{t.blogIntro}</p>
      </header>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4" role="group" aria-label={t.blogPostAudience}>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={audience === category.id}
            onClick={() => setAudience(category.id)}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap min-h-[40px] ${
              audience === category.id
                ? 'bg-red-800 border-red-800 text-amber-50'
                : 'bg-white border-amber-300 text-red-950 hover:bg-amber-50'
            }`}
          >
            {category.label}
          </button>
        ))}
      </div>

      {loading && posts.length === 0 ? (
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
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white border-2 border-amber-200 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.blogNoArticles}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPosts.map((post) => {
            const isExpanded = expandedPostId === post._id;
            const publishedDate = post.publishedAt || post.createdAt;
            return (
              <article
                key={post._id}
                className="bg-white border-2 border-amber-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-3"
              >
                <p className="text-xs font-semibold text-amber-800">
                  {post.audience === 'pandits' ? t.blogPanditCategory : t.blogUserCategory}
                </p>
                <h2 className="font-display text-xl font-semibold text-red-950">{post.title}</h2>
                <time
                  dateTime={publishedDate}
                  className="text-xs text-stone-600"
                >
                  {new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
                    dateStyle: 'medium',
                  }).format(new Date(publishedDate))}
                </time>
                <p className="text-sm text-stone-700 leading-relaxed">{post.excerpt}</p>
                {isExpanded && (
                  <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-wrap border-t border-amber-100 pt-4">
                    {post.content}
                  </p>
                )}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedPostId(isExpanded ? null : post._id)}
                  className="self-start mt-auto text-xs font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 min-h-[36px]"
                >
                  {isExpanded ? t.blogReadLess : t.blogReadMore}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
