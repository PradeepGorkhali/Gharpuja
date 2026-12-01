import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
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
            className="w-full sm:max-w-2xl bg-white rounded-2xl border-2 border-amber-300 shadow-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden"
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

            <div className="min-h-0 flex-1 p-5 space-y-4 overflow-y-auto overscroll-contain">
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
                  className="w-full max-h-28 rounded-xl object-contain bg-amber-50"
                />
              )}
              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostContent}</span>
                <textarea
                  required
                  minLength={20}
                  maxLength={20000}
                  rows={6}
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
              <div className="flex flex-wrap gap-2 pt-2">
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
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
