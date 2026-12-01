import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { getRitualCategoryLabel, RITUAL_CATEGORIES } from '../lib/ritualCategories.js';

const EMPTY_FORM = {
  title: '',
  excerpt: '',
  content: '',
  ritualSection: 'knowledge',
  ritualCategory: 'puja-vidhi',
  coverImage: '',
  isPublished: false,
};

export function AdminKarmakandaPanel() {
  const { lang, t } = useI18n();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [deletingArticleId, setDeletingArticleId] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [commentsArticle, setCommentsArticle] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusyId, setCommentBusyId] = useState(null);
  const [deletingCommentId, setDeletingCommentId] = useState(null);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await apiRequest('/api/admin/karmakanda', { authRequired: true });
      setArticles(Array.isArray(result?.articles) ? result.articles : []);
    } catch (error) {
      console.error('Could not load karmakanda articles:', error);
      setLoadError(error instanceof Error ? error.message : 'Could not load articles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles, retryCount]);

  const openNewArticle = () => {
    setEditingArticle(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
    setStatusMessage('');
  };

  const openEditArticle = (article) => {
    setEditingArticle(article);
    setForm({
      title: article.title,
      excerpt: article.excerpt,
      content: article.content,
      ritualSection: article.ritualSection,
      ritualCategory: article.ritualCategory,
      coverImage: article.coverImage,
      isPublished: article.isPublished,
    });
    setFormOpen(true);
    setStatusMessage('');
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingArticle(null);
    setForm(EMPTY_FORM);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatusMessage('');
    const wasEditing = Boolean(editingArticle);
    try {
      await apiRequest(
        wasEditing
          ? `/api/admin/karmakanda/${editingArticle._id}`
          : '/api/admin/karmakanda',
        {
          method: wasEditing ? 'PUT' : 'POST',
          authRequired: true,
          body: {
            ...form,
            title: form.title.trim(),
            excerpt: form.excerpt.trim(),
            content: form.content.trim(),
            coverImage: form.coverImage.trim(),
          },
        }
      );
      setStatusMessage(wasEditing ? t.karmakandaUpdated : t.karmakandaCreated);
      setFormOpen(false);
      setEditingArticle(null);
      setForm(EMPTY_FORM);
      await loadArticles();
    } catch (error) {
      console.error('Could not save karmakanda article:', error);
      setStatusMessage(error instanceof Error ? error.message : 'Could not save article.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (article) => {
    setDeleteBusy(true);
    setStatusMessage('');
    try {
      await apiRequest(`/api/admin/karmakanda/${article._id}`, {
        method: 'DELETE',
        authRequired: true,
      });
      setArticles((current) => current.filter((item) => item._id !== article._id));
      setDeletingArticleId(null);
      setStatusMessage(t.karmakandaDeleted);
    } catch (error) {
      console.error('Could not delete karmakanda article:', error);
      setStatusMessage(error instanceof Error ? error.message : 'Could not delete article.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const openComments = async (article) => {
    setCommentsArticle(article);
    setComments([]);
    setCommentsLoading(true);
    setCommentsError('');
    setEditingCommentId(null);
    setDeletingCommentId(null);
    try {
      const result = await apiRequest(`/api/admin/karmakanda/${article._id}/comments`, {
        authRequired: true,
      });
      setComments(Array.isArray(result?.comments) ? result.comments : []);
    } catch (error) {
      console.error('Could not load karmakanda comments:', error);
      setCommentsError(error instanceof Error ? error.message : 'Could not load comments.');
    } finally {
      setCommentsLoading(false);
    }
  };

  const closeComments = () => {
    if (commentBusyId) return;
    setCommentsArticle(null);
    setEditingCommentId(null);
    setDeletingCommentId(null);
  };

  const handleSaveComment = async (event, comment) => {
    event.preventDefault();
    const content = commentDraft.trim();
    if (!content) {
      setCommentsError(t.karmakandaCommentRequired);
      return;
    }
    setCommentBusyId(comment._id);
    setCommentsError('');
    try {
      const result = await apiRequest(
        `/api/admin/karmakanda/${commentsArticle._id}/comments/${comment._id}`,
        {
          method: 'PUT',
          authRequired: true,
          body: { content },
        }
      );
      setComments((current) => current.map((item) => (
        item._id === comment._id ? result.comment : item
      )));
      setEditingCommentId(null);
      setCommentDraft('');
    } catch (error) {
      console.error('Could not edit karmakanda comment:', error);
      setCommentsError(error instanceof Error ? error.message : 'Could not update comment.');
    } finally {
      setCommentBusyId(null);
    }
  };

  const handleDeleteComment = async (comment) => {
    setCommentBusyId(comment._id);
    setCommentsError('');
    try {
      await apiRequest(
        `/api/admin/karmakanda/${commentsArticle._id}/comments/${comment._id}`,
        { method: 'DELETE', authRequired: true }
      );
      setComments((current) => current.filter((item) => item._id !== comment._id));
      setArticles((current) => current.map((article) => (
        article._id === commentsArticle._id
          ? { ...article, commentsCount: Math.max(0, (article.commentsCount || 0) - 1) }
          : article
      )));
      setDeletingCommentId(null);
    } catch (error) {
      console.error('Could not delete karmakanda comment:', error);
      setCommentsError(error instanceof Error ? error.message : 'Could not delete comment.');
    } finally {
      setCommentBusyId(null);
    }
  };

  return (
    <section className="space-y-4">
      {statusMessage && (
        <p role="status" className="bg-amber-100 border border-amber-400 text-red-950 px-4 py-3 rounded-xl text-sm">
          {statusMessage}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openNewArticle}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[42px]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t.karmakandaAddArticle}
        </button>
      </div>

      {loading && articles.length === 0 ? (
        <p className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.blogLoading}
        </p>
      ) : loadError ? (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center">
          <p className="text-sm text-red-900">{loadError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-3 px-4 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold min-h-[40px]"
          >
            {t.blogRetry}
          </button>
        </div>
      ) : articles.length === 0 ? (
        <p className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.karmakandaNoAdminArticles}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {articles.map((article) => (
            <article key={article._id} className="bg-white border-2 border-amber-300 rounded-2xl p-5 flex flex-col gap-3">
              <img
                src={article.coverImage}
                alt=""
                className="w-full h-40 rounded-xl object-cover bg-amber-50"
                loading="lazy"
              />
              <p className="text-xs font-semibold text-amber-800">
                {RITUAL_CATEGORIES[article.ritualSection].label[lang]} ·{' '}
                {getRitualCategoryLabel(article.ritualSection, article.ritualCategory, lang)}
              </p>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-red-950">{article.title}</h3>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${
                  article.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-700'
                }`}>
                  {article.isPublished ? t.blogPublished : t.blogDraft}
                </span>
              </div>
              <p className="text-sm text-stone-700 line-clamp-2">{article.excerpt}</p>
              <div className="pt-3 border-t border-amber-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditArticle(article)}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-amber-400 border border-amber-500 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-500 min-h-[40px]"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.edit}
                </button>
                <button
                  type="button"
                  onClick={() => void openComments(article)}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-amber-300 text-red-900 rounded-xl text-xs font-semibold hover:bg-amber-50 min-h-[40px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.karmakandaManageComments}
                  {article.commentsCount > 0 ? ` (${article.commentsCount})` : ''}
                </button>
                {deletingArticleId === article._id ? (
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-red-800">{t.blogDeletePrompt}</span>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => void handleDelete(article)}
                      className="px-3 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold disabled:opacity-60 min-h-[40px]"
                    >
                      {deleteBusy ? t.blogSaving : t.confirmDelete}
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => setDeletingArticleId(null)}
                      className="px-3 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs min-h-[40px]"
                    >
                      {t.keep}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeletingArticleId(article._id)}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold hover:bg-red-100 min-h-[40px] ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.karmakandaDeleteArticle}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-center justify-center overflow-y-auto p-3 sm:p-4"
          onClick={closeForm}
        >
          <form
            onSubmit={handleSave}
            onClick={(event) => event.stopPropagation()}
            className="w-full sm:max-w-2xl bg-white rounded-2xl border-2 border-amber-300 shadow-2xl h-[min(78dvh,42rem)] max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between shrink-0">
              <h2 className="font-display text-lg font-semibold text-red-950">
                {editingArticle ? t.karmakandaEditArticle : t.karmakandaAddArticle}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label={t.close}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 p-4 sm:p-5 space-y-3 sm:space-y-4 overflow-y-auto overscroll-contain">
              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostTitle}</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostExcerpt}</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={300}
                  rows={2}
                  value={form.excerpt}
                  onChange={(event) => setForm({ ...form, excerpt: event.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-red-950 mb-1">{t.karmakandaSection}</span>
                  <select
                    required
                    value={form.ritualSection}
                    onChange={(event) => {
                      const section = event.target.value;
                      setForm({
                        ...form,
                        ritualSection: section,
                        ritualCategory: RITUAL_CATEGORIES[section].categories[0].id,
                      });
                    }}
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  >
                    {Object.entries(RITUAL_CATEGORIES).map(([id, section]) => (
                      <option key={id} value={id}>{section.label[lang]}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-red-950 mb-1">{t.karmakandaCategory}</span>
                  <select
                    required
                    value={form.ritualCategory}
                    onChange={(event) => setForm({ ...form, ritualCategory: event.target.value })}
                    className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                  >
                    {RITUAL_CATEGORIES[form.ritualSection].categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.label[lang]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.karmakandaCoverImage}</span>
                <input
                  type="url"
                  required
                  maxLength={2000}
                  value={form.coverImage}
                  onChange={(event) => setForm({ ...form, coverImage: event.target.value })}
                  placeholder="https://"
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                />
              </label>
              {form.coverImage && (
                <img
                  src={form.coverImage}
                  alt={t.karmakandaCoverImage}
                  className="w-full max-h-20 rounded-xl object-contain bg-amber-50"
                />
              )}
              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostContent}</span>
                <textarea
                  required
                  minLength={20}
                  maxLength={20000}
                  rows={4}
                  value={form.content}
                  onChange={(event) => setForm({ ...form, content: event.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-red-950">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(event) => setForm({ ...form, isPublished: event.target.checked })}
                />
                {t.blogPublishNow}
              </label>
            </div>
            <div className="shrink-0 flex flex-wrap gap-2 px-4 sm:px-5 py-3 border-t border-amber-200 bg-[#FFF8EB]">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-sm font-semibold hover:bg-red-900 disabled:opacity-60 min-h-[42px]"
              >
                {saving ? t.blogSaving : t.blogSave}
              </button>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="px-4 py-2.5 bg-white border border-amber-300 text-stone-700 rounded-xl text-sm font-semibold hover:bg-amber-50 disabled:opacity-60 min-h-[42px]"
              >
                {t.blogCancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {commentsArticle && (
        <div
          className="fixed inset-0 z-[80] bg-red-950/55 backdrop-blur-[2px] flex items-center justify-center overflow-y-auto p-3 sm:p-4"
          onClick={closeComments}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="karmakanda-comments-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[85dvh] bg-white rounded-2xl border-2 border-amber-300 shadow-2xl flex flex-col overflow-hidden"
          >
            <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 bg-[#FFF8EB] border-b border-amber-200">
              <div className="min-w-0">
                <h2 id="karmakanda-comments-title" className="font-display text-lg font-semibold text-red-950">
                  {t.karmakandaManageComments}
                </h2>
                <p className="text-xs text-stone-600 mt-1 truncate">{commentsArticle.title}</p>
              </div>
              <button
                type="button"
                onClick={closeComments}
                disabled={Boolean(commentBusyId)}
                aria-label={t.close}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60 disabled:opacity-60"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              {commentsError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5">
                  <p role="alert" className="text-sm text-red-800">{commentsError}</p>
                  {comments.length === 0 && (
                    <button
                      type="button"
                      onClick={() => void openComments(commentsArticle)}
                      className="mt-2 text-xs font-semibold text-red-800 underline"
                    >
                      {t.blogRetry}
                    </button>
                  )}
                </div>
              )}
              {commentsLoading ? (
                <p className="py-8 text-center text-sm text-stone-600">{t.blogCommentsLoading}</p>
              ) : comments.length === 0 && !commentsError ? (
                <p className="py-8 text-center text-sm text-stone-600">{t.blogNoComments}</p>
              ) : (
                comments.map((comment) => (
                  <article key={comment._id} className="rounded-xl border border-amber-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-red-950">{comment.authorName}</p>
                        <time dateTime={comment.createdAt} className="text-xs text-stone-500">
                          {new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(comment.createdAt))}
                        </time>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={Boolean(commentBusyId)}
                          onClick={() => {
                            setEditingCommentId(comment._id);
                            setCommentDraft(comment.content);
                            setCommentsError('');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 px-3 text-xs font-semibold text-red-900 hover:bg-amber-50 disabled:opacity-60"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.edit}
                        </button>
                        {deletingCommentId === comment._id ? (
                          <>
                            <button
                              type="button"
                              disabled={commentBusyId === comment._id}
                              onClick={() => void handleDeleteComment(comment)}
                              className="min-h-[36px] rounded-lg bg-red-800 px-3 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              {t.confirmDelete}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(commentBusyId)}
                              onClick={() => setDeletingCommentId(null)}
                              className="min-h-[36px] rounded-lg border border-amber-300 px-3 text-xs text-stone-700 disabled:opacity-60"
                            >
                              {t.keep}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(commentBusyId)}
                            onClick={() => setDeletingCommentId(comment._id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.karmakandaCommentDelete}
                          </button>
                        )}
                      </div>
                    </div>
                    {editingCommentId === comment._id ? (
                      <form
                        onSubmit={(event) => void handleSaveComment(event, comment)}
                        className="mt-3 space-y-2"
                      >
                        <textarea
                          required
                          minLength={1}
                          maxLength={1000}
                          rows={3}
                          value={commentDraft}
                          onChange={(event) => setCommentDraft(event.target.value)}
                          aria-label={t.blogCommentPlaceholder}
                          className="w-full rounded-xl border border-amber-300 p-3 text-sm text-stone-900 focus:border-red-700 focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={commentBusyId === comment._id}
                            className="min-h-[38px] rounded-lg bg-red-800 px-3 text-xs font-semibold text-white disabled:opacity-60"
                          >
                            {commentBusyId === comment._id ? t.blogSaving : t.blogSave}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(commentBusyId)}
                            onClick={() => {
                              setEditingCommentId(null);
                              setCommentDraft('');
                              setCommentsError('');
                            }}
                            className="min-h-[38px] rounded-lg border border-amber-300 px-3 text-xs text-stone-700 disabled:opacity-60"
                          >
                            {t.blogCancel}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className="mt-3 whitespace-pre-wrap break-words text-sm text-stone-700">
                        {comment.content}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
