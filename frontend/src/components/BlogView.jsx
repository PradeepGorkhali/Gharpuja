import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Heart,
  MessageCircle,
  RotateCw,
  Send,
  Share2,
  Star,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';

const VISITOR_ID_STORAGE_KEY = 'gharmapuja_blog_visitor_id';
const VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getLinkedPostId() {
  const match = window.location.hash.match(/^#blog-([0-9a-f]{24})$/i);
  return match?.[1] || null;
}

function createVisitorId() {
  const cryptoApi = window.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure browser storage is required for blog interactions.');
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
    console.warn('Could not read the blog visitor ID:', error);
  }

  const visitorId = createVisitorId();
  try {
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, visitorId);
  } catch (error) {
    console.warn('Could not save the blog visitor ID:', error);
  }
  return visitorId;
}

export function BlogView() {
  const { lang, t } = useI18n();
  const [visitorId] = useState(getVisitorId);
  const [linkedPostId, setLinkedPostId] = useState(getLinkedPostId);
  const [posts, setPosts] = useState([]);
  const [audience, setAudience] = useState('all');
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentsLoadingPostId, setCommentsLoadingPostId] = useState(null);
  const [commentsErrorByPost, setCommentsErrorByPost] = useState({});
  const [commentRetryCount, setCommentRetryCount] = useState(0);
  const [commentAuthorName, setCommentAuthorName] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [busyActionKey, setBusyActionKey] = useState('');
  const [postMessages, setPostMessages] = useState({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);

    apiRequest(`/api/blogs?visitorId=${encodeURIComponent(visitorId)}`)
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
  }, [retryCount, visitorId]);

  useEffect(() => {
    const updateLinkedPost = () => setLinkedPostId(getLinkedPostId());
    window.addEventListener('hashchange', updateLinkedPost);
    return () => window.removeEventListener('hashchange', updateLinkedPost);
  }, []);

  useEffect(() => {
    if (!linkedPostId || !posts.some((post) => post._id === linkedPostId)) return;
    setExpandedPostId(linkedPostId);
    window.requestAnimationFrame(() => {
      document.getElementById(`blog-${linkedPostId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }, [linkedPostId, posts]);

  useEffect(() => {
    if (
      !expandedPostId ||
      Object.prototype.hasOwnProperty.call(commentsByPost, expandedPostId)
    ) {
      return undefined;
    }

    let active = true;
    setCommentsLoadingPostId(expandedPostId);
    setCommentsErrorByPost((current) => ({ ...current, [expandedPostId]: '' }));
    apiRequest(`/api/blogs/${expandedPostId}/comments`)
      .then((result) => {
        if (active) {
          setCommentsByPost((current) => ({
            ...current,
            [expandedPostId]: Array.isArray(result?.comments) ? result.comments : [],
          }));
        }
      })
      .catch((error) => {
        console.error('Could not load blog comments:', error);
        if (active) {
          setCommentsErrorByPost((current) => ({
            ...current,
            [expandedPostId]: t.blogCommentsFailed,
          }));
        }
      })
      .finally(() => {
        if (active) setCommentsLoadingPostId(null);
      });

    return () => {
      active = false;
    };
  }, [commentsByPost, commentRetryCount, expandedPostId, t.blogCommentsFailed]);

  const filteredPosts = useMemo(
    () => (audience === 'all' ? posts : posts.filter((post) => post.audience === audience)),
    [audience, posts]
  );
  const categories = [
    { id: 'all', label: t.blogAllCategories },
    { id: 'pandits', label: t.blogPanditCategory },
    { id: 'users', label: t.blogUserCategory },
  ];

  const updatePostInteraction = (postId, interaction) => {
    setPosts((current) =>
      current.map((post) =>
        post._id === postId ? { ...post, ...interaction } : post
      )
    );
  };

  const setPostMessage = (postId, message) => {
    setPostMessages((current) => ({ ...current, [postId]: message }));
  };

  const handleLike = async (post) => {
    const nextLikedState = !post.likedByVisitor;
    setBusyActionKey(`${post._id}:like`);
    setPostMessage(post._id, '');
    try {
      const result = await apiRequest(`/api/blogs/${post._id}/like`, {
        method: 'PUT',
        body: { visitorId, liked: nextLikedState },
      });
      updatePostInteraction(post._id, result.interaction);
      setPostMessage(post._id, nextLikedState ? t.blogLikeSaved : t.blogUnlikeSaved);
    } catch (error) {
      console.error('Could not update blog like:', error);
      setPostMessage(post._id, error.message || t.blogInteractionFailed);
    } finally {
      setBusyActionKey('');
    }
  };

  const handleRating = async (post, rating) => {
    setBusyActionKey(`${post._id}:rating`);
    setPostMessage(post._id, '');
    try {
      const result = await apiRequest(`/api/blogs/${post._id}/rating`, {
        method: 'PUT',
        body: { visitorId, rating },
      });
      updatePostInteraction(post._id, result.interaction);
      setPostMessage(post._id, t.blogRatingSaved);
    } catch (error) {
      console.error('Could not save blog rating:', error);
      setPostMessage(post._id, error.message || t.blogInteractionFailed);
    } finally {
      setBusyActionKey('');
    }
  };

  const handleShare = async (post) => {
    const shareUrl = new URL(window.location.pathname, window.location.origin);
    shareUrl.searchParams.set('view', 'blog');
    shareUrl.hash = `blog-${post._id}`;
    const shareData = { title: post.title, text: post.excerpt, url: shareUrl.toString() };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        setPostMessage(post._id, t.blogLinkCopied);
      } else {
        window.prompt(t.blogCopyLinkPrompt, shareData.url);
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      console.error('Could not share blog post:', error);
      setPostMessage(post._id, t.blogShareFailed);
    }
  };

  const handleCommentSubmit = async (event, post) => {
    event.preventDefault();
    const authorName = commentAuthorName.trim();
    const content = commentDraft.trim();
    if (!authorName || !content) {
      setPostMessage(post._id, t.blogCommentFieldsRequired);
      return;
    }

    setCommentSubmitting(true);
    setPostMessage(post._id, '');
    try {
      const result = await apiRequest(`/api/blogs/${post._id}/comments`, {
        method: 'POST',
        body: { visitorId, authorName, content },
      });
      setCommentsByPost((current) => ({
        ...current,
        [post._id]: [result.comment, ...(current[post._id] || [])],
      }));
      updatePostInteraction(post._id, { commentsCount: (post.commentsCount || 0) + 1 });
      setCommentDraft('');
      setPostMessage(post._id, t.blogCommentSaved);
    } catch (error) {
      console.error('Could not submit blog comment:', error);
      setPostMessage(
        post._id,
        error.status === 429 ? t.blogCommentRateLimited : error.message || t.blogCommentFailed
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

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
                id={`blog-${post._id}`}
                className="scroll-mt-24 bg-white border-2 border-amber-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-3"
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
                <div className="flex flex-wrap items-center gap-2 border-t border-amber-100 pt-3">
                  <button
                    type="button"
                    aria-pressed={Boolean(post.likedByVisitor)}
                    disabled={busyActionKey === `${post._id}:like`}
                    onClick={() => void handleLike(post)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${
                      post.likedByVisitor
                        ? 'border-red-300 bg-red-50 text-red-800'
                        : 'border-amber-200 text-stone-700 hover:bg-amber-50'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${post.likedByVisitor ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    {post.likedByVisitor ? t.blogUnlike : t.blogLike}
                    <span>({post.likesCount || 0})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedPostId(isExpanded ? null : post._id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-200 px-3 text-xs font-semibold text-stone-700 hover:bg-amber-50"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {t.blogComments}
                    <span>({post.commentsCount || 0})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare(post)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-200 px-3 text-xs font-semibold text-stone-700 hover:bg-amber-50"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    {t.blogShare}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-semibold text-stone-700">
                    {t.blogRate}
                  </span>
                  {Array.from({ length: 5 }, (_, index) => {
                    const rating = index + 1;
                    return (
                      <button
                        key={rating}
                        type="button"
                        aria-label={t.blogRateWithStars.replace('{rating}', String(rating))}
                        aria-pressed={post.visitorRating === rating}
                        disabled={busyActionKey === `${post._id}:rating`}
                        onClick={() => void handleRating(post, rating)}
                        className="min-h-[36px] min-w-[32px] rounded-md text-amber-600 hover:bg-amber-50 disabled:opacity-60"
                      >
                        <Star
                          className={`mx-auto h-4 w-4 ${
                            post.visitorRating >= rating ? 'fill-current' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                  <span className="ml-1 inline-flex items-center gap-1 text-xs text-stone-600">
                    <Star className="h-3.5 w-3.5 fill-current text-amber-500" aria-hidden="true" />
                    {(post.ratingAverage || 0).toFixed(1)} ({post.ratingCount || 0})
                  </span>
                </div>
                {postMessages[post._id] && (
                  <p role="status" className="text-xs text-stone-700">
                    {postMessages[post._id]}
                  </p>
                )}
                {isExpanded && (
                  <section
                    aria-label={t.blogComments}
                    className="border-t border-amber-100 pt-4 space-y-4"
                  >
                    <h3 className="font-semibold text-sm text-red-950">
                      {t.blogComments} ({post.commentsCount || 0})
                    </h3>
                    {commentsLoadingPostId === post._id ? (
                      <p className="text-sm text-stone-600">{t.blogCommentsLoading}</p>
                    ) : commentsErrorByPost[post._id] ? (
                      <div className="space-y-2">
                        <p role="alert" className="text-sm text-red-800">
                          {commentsErrorByPost[post._id]}
                        </p>
                        <button
                          type="button"
                          onClick={() => setCommentRetryCount((count) => count + 1)}
                          className="text-xs font-semibold text-red-800 underline"
                        >
                          {t.blogRetry}
                        </button>
                      </div>
                    ) : commentsByPost[post._id]?.length ? (
                      <ul className="space-y-3">
                        {commentsByPost[post._id].map((comment) => (
                          <li
                            key={comment._id}
                            className="rounded-xl bg-amber-50/70 p-3"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-red-950">
                                {comment.authorName}
                              </span>
                              <time
                                dateTime={comment.createdAt}
                                className="text-[11px] text-stone-500"
                              >
                                {new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                }).format(new Date(comment.createdAt))}
                              </time>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-stone-700">
                              {comment.content}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-stone-600">{t.blogNoComments}</p>
                    )}
                    <form
                      onSubmit={(event) => void handleCommentSubmit(event, post)}
                      className="space-y-2"
                    >
                      <input
                        type="text"
                        value={commentAuthorName}
                        onChange={(event) => setCommentAuthorName(event.target.value)}
                        maxLength={50}
                        placeholder={t.blogNamePlaceholder}
                        aria-label={t.blogNamePlaceholder}
                        className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-sm text-stone-900 focus:border-red-700 focus:outline-none"
                      />
                      <textarea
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
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-800 px-4 py-2 text-xs font-semibold text-amber-50 hover:bg-red-900 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        {commentSubmitting ? t.blogCommentSubmitting : t.blogAddComment}
                      </button>
                    </form>
                  </section>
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
