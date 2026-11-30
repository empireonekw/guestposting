'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, ExternalLink, Trash2, ArrowLeft, Save } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/Pagination';
import { Field, Input, Textarea, Select } from '@/components/ui/Field';
import ArticleEditor from '@/components/editor/ArticleEditor';

// Admin → Blog and Admin → Pages (Module 12). One screen for both:
// `kind` is 'post' (public at /blog/<slug>) or 'page' (/pages/<slug>).

const TEXT = {
  post: { title: 'Blog', one: 'post', base: '/admin/blog', pub: '/blog', intro: 'Articles for the public blog at /blog. Published posts appear there and in the sitemap.' },
  page: { title: 'Pages', one: 'page', base: '/admin/pages', pub: '/pages', intro: 'Simple pages at /pages/<address>, for example an “About us” page. Link to them from the announcement bar or anywhere else.' },
};
const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

export const AdminPostList = ({ kind }) => {
  const t = TEXT[kind];
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api.get(`/admin/posts?kind=${kind}&page=${page}`).then(({ data: d }) => setData(d)).catch((err) => setError(err.response?.data?.message || 'Could not load.'));
  }, [kind, page]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-ink">{t.title}</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-ink-soft">{t.intro}</p>
        </div>
        <Button href={`${t.base}/new`}><Plus size={15} /> New {t.one}</Button>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        {!data ? <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
          : data.posts.length === 0 ? <p className="p-12 text-center text-[14px] text-ink-soft">No {t.one}s yet. Write the first one.</p>
          : (
            <ul className="divide-y divide-line">
              {data.posts.map((p) => (
                <li key={p._id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <Link href={`${t.base}/${p._id}`} className="text-[14px] font-semibold text-ink hover:text-brand-700">{p.title}</Link>
                    <p className="truncate text-[12px] text-ink-faint">{t.pub}/{p.slug} · {p.words || 0} words · updated {day(p.updatedAt)}{p.publishedAt ? ` · published ${day(p.publishedAt)}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.status === 'published' ? 'success' : 'neutral'}>{p.status === 'published' ? 'Published' : 'Draft'}</Badge>
                    {p.status === 'published' && <Button size="sm" variant="ghost" href={`${t.pub}/${p.slug}`} target="_blank"><ExternalLink size={14} /> View</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
      </section>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label={`${t.one}s`} />}
    </div>
  );
};

const EMPTY = { title: '', slug: '', excerpt: '', bodyHtml: '', tags: '', status: 'draft', seoTitle: '', seoDescription: '' };

export const AdminPostEdit = ({ kind, id }) => {
  const t = TEXT[kind];
  const router = useRouter();
  const isNew = id === 'new';
  const [f, setF] = useState(isNew ? EMPTY : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [state, setState] = useState({ busy: false, error: '', field: '', saved: '' });
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (isNew) return;
    api.get(`/admin/posts/${id}`).then(({ data }) => setF({
      title: data.title, slug: data.slug, excerpt: data.excerpt || '', bodyHtml: data.bodyHtml || '', tags: (data.tags || []).join(', '),
      status: data.status, seoTitle: data.seoTitle || '', seoDescription: data.seoDescription || '', publishedAt: data.publishedAt,
    })).catch((err) => setLoadError(err.response?.data?.message || 'Could not load.'));
  }, [id, isNew]);

  if (loadError) return <p className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{loadError}</p>;
  if (!f) return <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;

  const set = (k, v) => {
    setF((x) => ({ ...x, [k]: v, ...(k === 'title' && !slugTouched ? { slug: slugify(v) } : {}) }));
    setState((s) => ({ ...s, error: s.field === k ? '' : s.error, field: s.field === k ? '' : s.field, saved: '' }));
  };
  const save = async (status) => {
    setState({ busy: true, error: '', field: '', saved: '' });
    const body = { ...f, status: status || f.status };
    try {
      const { data } = isNew ? await api.post(`/admin/posts?kind=${kind}`, body) : await api.put(`/admin/posts/${id}`, body);
      if (isNew) { router.replace(`${t.base}/${data._id}`); return; }
      setF((x) => ({ ...x, status: data.status, slug: data.slug, publishedAt: data.publishedAt }));
      setState({ busy: false, error: '', field: '', saved: data.status === 'published' ? 'Saved and published.' : 'Draft saved.' });
    } catch (err) {
      const d = err.response?.data;
      setState({ busy: false, error: d?.message || 'Could not save.', field: d?.field || '', saved: '' });
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete this ${t.one}? This can’t be undone.`)) return;
    try {
      await api.delete(`/admin/posts/${id}`);
      router.replace(t.base);
    } catch (err) {
      setState((s) => ({ ...s, error: err.response?.data?.message || 'Could not delete.' }));
    }
  };
  const err = (k) => (state.field === k ? state.error : '');

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <Link href={t.base} className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink"><ArrowLeft size={16} /> {t.title}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight text-ink">{isNew ? `New ${t.one}` : f.title || `Edit ${t.one}`}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {f.status === 'published' && !isNew && <Button variant="ghost" href={`${t.pub}/${f.slug}`} target="_blank"><ExternalLink size={14} /> View</Button>}
          {!isNew && <Button variant="ghost" onClick={remove}><Trash2 size={14} /> Delete</Button>}
          {f.status === 'published'
            ? <Button variant="secondary" loading={state.busy} onClick={() => save('draft')}>Unpublish</Button>
            : <Button variant="secondary" loading={state.busy} onClick={() => save('draft')}><Save size={14} /> Save draft</Button>}
          <Button loading={state.busy} onClick={() => save('published')}>{f.status === 'published' ? 'Save' : 'Publish'}</Button>
        </div>
      </div>
      {state.saved && <p className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800">{state.saved}</p>}
      {state.error && !['title', 'slug', 'bodyHtml'].includes(state.field) && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px] [&>*]:min-w-0">
        <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          <Field label="Title" htmlFor="p-title" required error={err('title')}>
            <Input id="p-title" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={160} error={err('title')} />
          </Field>
          <Field label="Summary" htmlFor="p-excerpt" hint="One or two sentences shown under the title and in lists.">
            <Textarea id="p-excerpt" value={f.excerpt} onChange={(e) => set('excerpt', e.target.value)} maxLength={400} rows={2} />
          </Field>
          <Field label="Text" htmlFor="p-body" error={err('bodyHtml')}>
            <ArticleEditor id="p-body" value={f.bodyHtml} onChange={(html) => set('bodyHtml', html)} placeholder="Write here, or paste from Word or Google Docs…" error={err('bodyHtml')} minHeight="min-h-[420px]" />
          </Field>
        </section>
        <aside className="space-y-4">
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <Field label="Web address" htmlFor="p-slug" error={err('slug')} hint={`${t.pub}/${f.slug || '…'}`}>
              <Input id="p-slug" value={f.slug} onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} maxLength={100} error={err('slug')} />
            </Field>
            {kind === 'post' && (
              <Field label="Tags" htmlFor="p-tags" hint="Comma-separated, up to 8.">
                <Input id="p-tags" value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="guest posting, link building" />
              </Field>
            )}
            <Field label="Status" htmlFor="p-status">
              <Select id="p-status" value={f.status} onChange={(e) => set('status', e.target.value)}>
                <option value="draft">Draft (only our team sees it)</option>
                <option value="published">Published</option>
              </Select>
            </Field>
          </section>
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <p className="text-[14px] font-semibold text-ink">Search engines</p>
            <Field label="Search title" htmlFor="p-seot" hint={`${f.seoTitle.length}/70. Empty: the title.`}>
              <Input id="p-seot" value={f.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} maxLength={70} />
            </Field>
            <Field label="Search description" htmlFor="p-seod" hint={`${f.seoDescription.length}/170. Empty: the summary.`}>
              <Textarea id="p-seod" value={f.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} maxLength={170} rows={3} />
            </Field>
          </section>
        </aside>
      </div>
    </div>
  );
};
