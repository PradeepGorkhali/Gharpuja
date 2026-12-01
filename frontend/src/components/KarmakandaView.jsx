import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Heart,
  RotateCw,
  Send,
  Share2,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { getRitualCategoryLabel, RITUAL_CATEGORIES } from '../lib/ritualCategories.js';

const VISITOR_ID_STORAGE_KEY = 'gharmapuja_karmakanda_visitor_id';
const VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createVisitorId() {
  const cryptoApi = window.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure browser storage is required for article interactions.');
  }
  if (cryptoApi.randomUUID) return cryptoApi.randomUUID();

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

function getVisitorId() {
  try {
    const savedId = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (savedId && VISITOR_ID_PATTERN.test(savedId)) return savedId;
  } catch (error) {
    console.warn('Could not read the karmakanda visitor ID:', error);
  }

  const visitorId = createVisitorId();
  try {
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, visitorId);
  } catch (error) {
    console.warn('Could not save the karmakanda visitor ID:', error);
  }
  return visitorId;
}

function getLinkedArticleId() {
  const articleId = new URLSearchParams(window.location.search).get('article');
  return articleId && /^[0-9a-f]{24}$/i.test(articleId) ? articleId : null;
}

export function KarmakandaView() {
  const { lang, t } = useI18n();
  const [visitorId] = useState(getVisitorId);
  const [articles, setArticles] = useState([]);
  const [section, setSection] = useState('all');
  const [category, setCategory] = useState('all');
  const [selectedArticleId, setSelectedArticleId] = useState(getLinkedArticleId);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [commentRetryCount, setCommentRetryCount] = useState(0);
  const [commentAuthorName, setCommentAuthorName] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [interactionMessage, setInteractionMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    apiRequest(`/api/karmakanda?visitorId=${encodeURIComponent(visitorId)}`)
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
  }, [retryCount, visitorId]);

  useEffect(() => {
    const handlePopState = () => setSelectedArticleId(getLinkedArticleId());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!selectedArticleId) return undefined;
    let active = true;
    setComments([]);
    setCommentsLoading(true);
    setCommentsError('');
    apiRequest(`/api/karmakanda/${selectedArticleId}/comments`)
      .then((result) => {
        if (active) setComments(Array.isArray(result?.comments) ? result.comments : []);
      })
      .catch((error) => {
        console.error('Could not load karmakanda comments:', error);
        if (active) setCommentsError(t.blogCommentsFailed);
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [commentRetryCount, selectedArticleId, t.blogCommentsFailed]);

  const filteredArticles = useMemo(
    () => articles.filter((article) => (
      (section === 'all' || article.ritualSection === section) &&
      (category === 'all' || article.ritualCategory === category)
    )),
    [articles, category, section]
  );
  const visibleCategories = section === 'all' ? [] : RITUAL_CATEGORIES[section].categories;
  const selectedArticle = articles.find((article) => article._id === selectedArticleId);

  useEffect(() => {
    if (selectedArticle) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedArticle]);

  const openArticle = (articleId) => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'karmakanda');
    url.searchParams.set('article', articleId);
    window.history.pushState({}, '', url);
    setInteractionMessage('');
    setSelectedArticleId(articleId);
  };

  const returnToArticleList = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'karmakanda');
    url.searchParams.delete('article');
    window.history.replaceState({}, '', url);
    setSelectedArticleId(null);
    setInteractionMessage('');
  };

  const handleLike = async () => {
    if (!selectedArticle || likeBusy) return;
    const liked = !selectedArticle.likedByVisitor;
    setLikeBusy(true);
    setInteractionMessage('');
    try {
      const result = await apiRequest(`/api/karmakanda/${selectedArticle._id}/like`, {
        method: 'PUT',
        body: { visitorId, liked },
      });
      setArticles((current) => current.map((article) => (
        article._id === selectedArticle._id
          ? { ...article, ...result.interaction }
          : article
      )));
      setInteractionMessage(liked ? t.blogLikeSaved : t.blogUnlikeSaved);
    } catch (error) {
      console.error('Could not update karmakanda like:', error);
      setInteractionMessage(error.message || t.blogInteractionFailed);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleShare = async () => {
    if (!selectedArticle) return;
    const shareUrl = new URL(window.location.pathname, window.location.origin);
    shareUrl.searchParams.set('view', 'karmakanda');
    shareUrl.searchParams.set('article', selectedArticle._id);
    const shareData = {
      title: selectedArticle.title,
      text: selectedArticle.excerpt,
      url: shareUrl.toString(),
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        setInteractionMessage(t.blogLinkCopied);
      } else {
        window.prompt(t.blogCopyLinkPrompt, shareData.url);
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      console.error('Could not share karmakanda article:', error);
      setInteractionMessage(t.blogShareFailed);
    }
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    if (!selectedArticle) return;
    const authorName = commentAuthorName.trim();
    const content = commentDraft.trim();
    if (!authorName || !content) {
      setInteractionMessage(t.blogCommentFieldsRequired);
      return;
    }

    setCommentSubmitting(true);
    setInteractionMessage('');
    try {
      const result = await apiRequest(`/api/karmakanda/${selectedArticle._id}/comments`, {
        method: 'POST',
        body: { visitorId, authorName, content },
      });
      setComments((current) => [result.comment, ...current]);
      setArticles((current) => current.map((article) => (
        article._id === selectedArticle._id
          ? { ...article, commentsCount: (article.commentsCount || 0) + 1 }
          : article
      )));
      setCommentDraft('');
      setInteractionMessage(t.blogCommentSaved);
    } catch (error) {
      console.error('Could not submit karmakanda comment:', error);
      setInteractionMessage(
        error.status === 429 ? t.blogCommentRateLimited : error.message || t.blogCommentFailed
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  if (selectedArticle) {
    return (
      <section className="max-w-4xl mx-auto w-full px-3 sm:px-6 py-6 sm:py-10">
        <button
          type="button"
          onClick={returnToArticleList}
          className="inline-flex items-center gap-2 min-h-[42px] px-3 mb-5 rounded-xl border border-amber-300 bg-white text-sm font-semibold text-red-900 hover:bg-amber-50"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t.karmakandaBackToArticles}
        </button>
        <article className="bg-white border-2 border-amber-200 rounded-2xl overflow-hidden">
          <img
            src={selectedArticle.coverImage}
            alt={selectedArticle.title}
            className="w-full max-h-[28rem] object-cover bg-amber-50"
          />
          <div className="p-5 sm:p-8">
            <p className="text-sm font-semibold text-amber-800">
              {RITUAL_CATEGORIES[selectedArticle.ritualSection].label[lang]} ·{' '}
              {getRitualCategoryLabel(
                selectedArticle.ritualSection,
                selectedArticle.ritualCategory,
                lang
              )}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-red-950 mt-3">
              {selectedArticle.title}
            </h1>
            <p className="text-base text-stone-700 leading-relaxed mt-4 border-b border-amber-100 pb-5">
              {selectedArticle.excerpt}
            </p>
            <div className="mt-6 text-base text-stone-800 leading-8 whitespace-pre-wrap break-words">
              {selectedArticle.content}
            </div>
            <div className="mt-8 border-t border-amber-100 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={Boolean(selectedArticle.likedByVisitor)}
                  disabled={likeBusy}
                  onClick={() => void handleLike()}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold disabled:opacity-60 ${
                    selectedArticle.likedByVisitor
                      ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-amber-200 text-stone-700 hover:bg-amber-50'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${selectedArticle.likedByVisitor ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  {selectedArticle.likedByVisitor ? t.blogUnlike : t.blogLike}
                  <span>({selectedArticle.likesCount || 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-200 px-4 text-sm font-semibold text-stone-700 hover:bg-amber-50"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  {t.blogShare}
                </button>
              </div>
              {interactionMessage && (
                <p role="status" className="mt-3 text-sm text-stone-700">
                  {interactionMessage}
                </p>
              )}
            </div>
            <section aria-label={t.blogComments} className="mt-8 border-t border-amber-100 pt-6">
              <h2 className="font-display text-xl font-semibold text-red-950">
                {t.blogComments} ({selectedArticle.commentsCount || 0})
              </h2>
              {commentsLoading ? (
                <p className="mt-4 text-sm text-stone-600">{t.blogCommentsLoading}</p>
              ) : commentsError ? (
                <div className="mt-4 space-y-2">
                  <p role="alert" className="text-sm text-red-800">{commentsError}</p>
                  <button
                    type="button"
                    onClick={() => setCommentRetryCount((count) => count + 1)}
                    className="text-xs font-semibold text-red-800 underline"
                  >
                    {t.blogRetry}
                  </button>
                </div>
              ) : comments.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {comments.map((comment) => (
                    <li key={comment._id} className="rounded-xl bg-amber-50/70 p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-red-950">{comment.authorName}</span>
                        <time dateTime={comment.createdAt} className="text-xs text-stone-500">
                          {new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(comment.createdAt))}
                        </time>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-700">
                        {comment.content}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-stone-600">{t.blogNoComments}</p>
              )}
              <form onSubmit={(event) => void handleCommentSubmit(event)} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  value={commentAuthorName}
                  onChange={(event) => setCommentAuthorName(event.target.value)}
                  maxLength={50}
                  placeholder={t.blogNamePlaceholder}
                  aria-label={t.blogNamePlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-amber-300 bg-white px-3 text-sm text-stone-900 focus:border-red-700 focus:outline-none"
                />
                <textarea
                  required
                  value={commentDraft}
                  onChange={(event) => setCommentDraft(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder={t.blogCommentPlaceholder}
                  aria-label={t.blogCommentPlaceholder}
                  className="w-full rounded-xl border border-amber-300 bg-white p-3 text-sm text-stone-900 focus:border-red-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={commentSubmitting}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-800 px-4 py-2 text-sm font-semibold text-amber-50 hover:bg-red-900 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {commentSubmitting ? t.blogCommentSubmitting : t.blogAddComment}
                </button>
              </form>
            </section>
          </div>
        </article>
      </section>
    );
  }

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
                      onClick={() => openArticle(article._id)}
                      className="text-left hover:text-red-800 focus-visible:outline-2 focus-visible:outline-red-800 rounded"
                    >
                      {article.title}
                    </button>
                  </h2>
                  <p className="text-sm text-stone-700 leading-relaxed">{article.excerpt}</p>
                  <button
                    type="button"
                    onClick={() => openArticle(article._id)}
                    className="self-start mt-auto text-xs font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 min-h-[36px]"
                  >
                    {t.blogReadMore}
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
