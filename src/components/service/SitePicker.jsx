'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, Loader2, ExternalLink, ArrowLeft, Send } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import Badge from '@/components/ui/Badge';
import Flag from '@/components/ui/Flag';
import Pagination from '@/components/Pagination';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import ArticleEditor from '@/components/editor/ArticleEditor';
import { compact, money } from '@/lib/format';
import { PRODUCT_LABEL } from '@/data/products';

// Admin: pick a website from the marketplace for a link package and order
// the post there. Only sites that keep the package's promise are listed.

const SitePicker = ({ order, onAct, onClose, busy }) => {
  const [product, setProduct] = useState(order.criteria?.product || 'guest_post');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [site, setSite] = useState(null);
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(() => {
      const q = new URLSearchParams({ product, page: String(page), ...(search.trim() ? { search: search.trim() } : {}) });
      api.get(`/admin/service-orders/${order._id}/sites?${q}`)
        .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
        .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load the websites.'); });
    }, 250);
    return () => clearTimeout(t);
  }, [order._id, product, search, page]);

  return (
    <Dialog open size="lg" onClose={onClose} title={site ? `Order on ${site.domain}` : 'Pick a website'}>
      {site ? (
        <PlaceForm order={order} site={site} product={product} busy={busy} onBack={() => setSite(null)} onAct={onAct} onDone={onClose} />
      ) : (
        <div className="max-h-[70vh] overflow-y-auto">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Search websites</span>
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by domain…" className="h-10 w-full rounded-lg border border-line pl-8 pr-3 text-[13px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
            </label>
            <Select value={product} onChange={(e) => { setProduct(e.target.value); setPage(1); }} aria-label="Product" className="sm:w-44">
              {Object.entries(PRODUCT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <p className="mt-2 text-[12px] text-ink-faint">Sites that match the package, cheapest first. Sites already in it are left out. The price is what the publisher earns.</p>
          {error ? <p className="p-8 text-center text-[13px] text-danger">{error}</p> : !data ? (
            <div className="p-10 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>
          ) : data.sites.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-ink-soft">No website matches{search ? ' this search' : ' this package right now'}. You can still add a live link by hand.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
              {data.sites.map((s) => (
                <li key={s._id} className="flex items-center gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-ink">
                      {s.country && <Flag code={s.country} />}
                      <span className="truncate">{s.domain}</span>
                      <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Open ${s.domain}`} className="text-ink-faint hover:text-brand-700"><ExternalLink size={12} /></a>
                      {s.own && <Badge tone="brand">Your own site</Badge>}
                      {s.away && <Badge tone="warning">Away</Badge>}
                    </p>
                    <p className="text-[12px] text-ink-faint">DR {s.dr || '–'} · DA {s.da || '–'} · {compact(s.traffic)} traffic · {s.turnaroundDays ?? 3}d · {s.seller}</p>
                  </div>
                  <span className="text-[14px] font-semibold tabular-nums text-ink">{money(s.price)}</span>
                  <Button size="sm" variant="secondary" disabled={s.own || s.away} onClick={() => setSite(s)} title={s.own ? 'Publish it yourself, then add the link by hand' : undefined}>Choose</Button>
                </li>
              ))}
            </ul>
          )}
          {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="sites" />}
        </div>
      )}
    </Dialog>
  );
};

const PlaceForm = ({ order, site, product, busy, onBack, onAct, onDone }) => {
  const insertion = product === 'link_insertion';
  const targets = order.targets || [];
  const [f, setF] = useState({
    targetUrl: targets[0]?.url || '', anchorText: targets[0]?.anchor || '', contentSource: order.criteria?.articleIncluded ? 'seller' : 'buyer',
    articleHtml: '', articleLink: '', contentNotes: insertion ? '' : order.brief?.notes || '', insertPage: '',
  });
  const [error, setError] = useState('');
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setError(''); };
  const submit = async (e) => {
    e.preventDefault();
    const res = await onAct('place_order', {
      listingId: site._id, product, targetUrl: f.targetUrl, anchorText: f.anchorText, contentNotes: f.contentNotes || undefined,
      ...(insertion ? { insertPage: f.insertPage || undefined } : { contentSource: f.contentSource, ...(f.contentSource === 'buyer' ? { articleHtml: f.articleHtml || undefined, articleLink: f.articleLink || undefined } : {}) }),
    });
    if (res) setError(res.message);
    else onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink"><ArrowLeft size={14} /> Other websites</button>
      <p className="rounded-xl bg-canvas p-3 text-[13px] text-ink-soft">{PRODUCT_LABEL[product]} on <strong className="text-ink">{site.domain}</strong> for {money(site.price)}. This places a normal order with you as the buyer: the publisher publishes, the link is checked, and you approve it.</p>
      {targets.length > 1 && (
        <Field label="Use one of the buyer’s pages" htmlFor="pf-t">
          <Select id="pf-t" onChange={(e) => { const t = targets[Number(e.target.value)]; set('targetUrl', t.url); set('anchorText', t.anchor); }}>
            {targets.map((t, i) => <option key={i} value={i}>{t.anchor} → {t.url}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Target URL" required htmlFor="pf-u"><Input id="pf-u" value={f.targetUrl} onChange={(e) => set('targetUrl', e.target.value)} /></Field>
        <Field label="Anchor text" required htmlFor="pf-a"><Input id="pf-a" value={f.anchorText} onChange={(e) => set('anchorText', e.target.value)} maxLength={200} /></Field>
      </div>
      {insertion ? (
        <Field label="Article to add it to (optional)" htmlFor="pf-p"><Input id="pf-p" value={f.insertPage} onChange={(e) => set('insertPage', e.target.value)} placeholder={`https://${site.domain}/an-article`} /></Field>
      ) : (
        <>
          <Field label="Article" htmlFor="pf-s">
            <Select id="pf-s" value={f.contentSource} onChange={(e) => set('contentSource', e.target.value)}>
              <option value="seller">The publisher writes it</option>
              <option value="buyer">We send it</option>
            </Select>
          </Field>
          {f.contentSource === 'buyer' && (
            <>
              <ArticleEditor id="pf-art" value={f.articleHtml} onChange={(html) => set('articleHtml', html)} minHeight="min-h-[160px]" />
              <Field label="…or a link to it" htmlFor="pf-l"><Input id="pf-l" value={f.articleLink} onChange={(e) => set('articleLink', e.target.value)} placeholder="https://docs.google.com/…" /></Field>
            </>
          )}
        </>
      )}
      <Field label={!insertion && f.contentSource === 'seller' ? 'What should the article be about?' : 'Notes for the publisher'} required={!insertion && f.contentSource === 'seller'} htmlFor="pf-n" hint={site.contentRules ? `Publisher’s rules: ${site.contentRules}` : undefined}>
        <Textarea id="pf-n" value={f.contentNotes} onChange={(e) => set('contentNotes', e.target.value)} maxLength={5000} />
      </Field>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      <div className="flex justify-end"><Button type="submit" loading={busy}><Send size={15} /> Order on {site.domain}</Button></div>
    </form>
  );
};

export default SitePicker;
