import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';

const EMPTY_FORM = {
  title: '',
  excerpt: '',
  content: '',
  audience: 'users',
  isPublished: false,
};

export function AdminBlogPanel() {
  const { lang, t } = useI18n();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [deletingPostId, setDeletingPostId] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await apiRequest('/api/admin/blogs', {
        authRequired: true,
        sameOrigin: true,
      });
      setPosts(Array.isArray(result?.posts) ? result.posts : []);
    } catch (error) {
      console.error('Could not load admin blog posts:', error);
      setLoadError(error instanceof Error ? error.message : t.blogLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [t.blogLoadFailed]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts, retryCount]);

  const openNewPost = () => {
    setEditingPost(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
    setStatusMessage('');
  };

  const openEditPost = (post) => {
    setEditingPost(post);
    setForm({
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      audience: post.audience,
      isPublished: post.isPublished,
    });
    setFormOpen(true);
    setStatusMessage('');
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingPost(null);
    setForm(EMPTY_FORM);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatusMessage('');
    const wasEditing = Boolean(editingPost);

    try {
      await apiRequest(
        wasEditing ? `/api/admin/blogs/${editingPost._id}` : '/api/admin/blogs',
        {
          method: wasEditing ? 'PUT' : 'POST',
          authRequired: true,
          sameOrigin: true,
          body: {
            ...form,
            title: form.title.trim(),
            excerpt: form.excerpt.trim(),
            content: form.content.trim(),
          },
        }
      );
      setStatusMessage(wasEditing ? t.blogUpdated : t.blogCreated);
      setFormOpen(false);
      setEditingPost(null);
      setForm(EMPTY_FORM);
      await loadPosts();
    } catch (error) {
      console.error('Could not save blog post:', error);
      setStatusMessage(error instanceof Error ? error.message : t.blogSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post) => {
    setDeleteBusy(true);
    setStatusMessage('');
    try {
      await apiRequest(`/api/admin/blogs/${post._id}`, {
        method: 'DELETE',
        authRequired: true,
        sameOrigin: true,
      });
      setPosts((current) => current.filter((item) => item._id !== post._id));
      setDeletingPostId(null);
      setStatusMessage(t.blogDeleted);
    } catch (error) {
      console.error('Could not delete blog post:', error);
      setStatusMessage(error instanceof Error ? error.message : t.blogDeleteFailed);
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
          onClick={openNewPost}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold hover:bg-red-900 min-h-[42px]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t.blogAddPost}
        </button>
      </div>

      {loading && posts.length === 0 ? (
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
      ) : posts.length === 0 ? (
        <p className="bg-white border-2 border-amber-300 rounded-2xl p-8 text-center text-sm text-stone-600">
          {t.blogNoAdminPosts}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {posts.map((post) => (
            <article
              key={post._id}
              className="bg-white border-2 border-amber-300 rounded-2xl p-5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-amber-800">
                    {post.audience === 'pandits' ? t.blogAudiencePandits : t.blogAudienceUsers}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-red-950 mt-1">
                    {post.title}
                  </h3>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${
                    post.isPublished
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {post.isPublished ? t.blogPublished : t.blogDraft}
                </span>
              </div>
              <p className="text-sm text-stone-700 line-clamp-2">{post.excerpt}</p>
              {post.publishedAt && (
                <time className="text-xs text-stone-500">
                  {new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
                    dateStyle: 'medium',
                  }).format(new Date(post.publishedAt))}
                </time>
              )}
              <div className="pt-3 border-t border-amber-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditPost(post)}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-amber-400 border border-amber-500 text-red-950 rounded-xl text-xs font-semibold hover:bg-amber-500 min-h-[40px]"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.edit}
                </button>
                {deletingPostId === post._id ? (
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-red-800">{t.blogDeletePrompt}</span>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => void handleDelete(post)}
                      className="px-3 py-2 bg-red-800 text-amber-50 rounded-xl text-xs font-semibold disabled:opacity-60 min-h-[40px]"
                    >
                      {deleteBusy ? t.blogSaving : t.confirmDelete}
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => setDeletingPostId(null)}
                      className="px-3 py-2 bg-white border border-amber-300 text-stone-700 rounded-xl text-xs min-h-[40px]"
                    >
                      {t.keep}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeletingPostId(post._id)}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-red-50 border border-red-300 text-red-800 rounded-xl text-xs font-semibold hover:bg-red-100 min-h-[40px] ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.blogDeletePost}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-[70] bg-red-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeForm}
        >
          <form
            onSubmit={handleSave}
            onClick={(event) => event.stopPropagation()}
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-red-950">
                {editingPost ? t.blogEditPost : t.blogAddPost}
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

            <div className="p-5 space-y-4 overflow-y-auto">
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

              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostContent}</span>
                <textarea
                  required
                  minLength={20}
                  maxLength={20000}
                  rows={10}
                  value={form.content}
                  onChange={(event) => setForm({ ...form, content: event.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-red-950 mb-1">{t.blogPostAudience}</span>
                <select
                  required
                  value={form.audience}
                  onChange={(event) => setForm({ ...form, audience: event.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 rounded-xl text-sm min-h-[42px]"
                >
                  <option value="pandits">{t.blogAudiencePandits}</option>
                  <option value="users">{t.blogAudienceUsers}</option>
                </select>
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
