'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Send, ShieldCheck, Clock, FileText, PenLine, ScanText } from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import { refreshLists } from '@/lib/buyerLists';
import Button from '@/components/ui/Button';
import { Field, Input, Textarea, Select } from '@/components/ui/Field';
import { FindingList, CheckStats } from '@/components/content/ContentFindings';
import { RESTRICTED_TOPICS } from '@/data/listingOptions';
import ArticleEditor from '@/components/editor/ArticleEditor';
import CouponField from '@/components/buying/CouponField';
import { useAgencyCheckout, agencyOff, ProjectSelect, AgencyDiscountLine } from '@/components/agency/AgencyCheckout';
import { AwayNotice } from '@/components/seller/SellerBadges';
import { compact, money } from '@/lib/format';
import { productPrice, topicExtra } from '@/data/products';

// One-form ordering: everything the publisher needs (the article or the
// topic, target URL and anchor text; for a link insertion just the link) is sent with the order, so they can
// publish straight away. Sellers and agencies can add their client's name.

const PlaceOrder = () => {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useSession();
  const [listing, setListing] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [f, setF] = useState({ contentSource: 'buyer', articleHtml: '', articleLink: '', targetUrl: '', anchorText: '', contentNotes: '', clientName: '', insertPage: '' });
  const [product, setProduct] = useState('guest_post');
  const [words, setWords] = useState(0);
  const [showLink, setShowLink] = useState(false);
  const [coupon, setCoupon] = useState(null);
  const agency = useAgencyCheckout();
  const [projectId, setProjectId] = useState('');
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  // Module 10: a restricted topic (extra price) and the article check.
  const [topic, setTopic] = useState('');
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);

  // ?product=link_insertion opens the link insertion form.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('product') === 'link_insertion') setProduct('link_insertion');
  }, []);

  useEffect(() => {
    api.get(`/listings/${id}`)
      .then(({ data }) => setListing(data))
      .catch((err) => setLoadError(err.response?.status === 404 ? 'This website is no longer available.' : 'Could not load this website.'));
  }, [id]);

  const set = (k, v) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setFormError('');
    if (['articleHtml', 'anchorText', 'targetUrl'].includes(k)) setCheck(null);
  };
  const chooseTopic = (v) => { setTopic(v); setCoupon(null); setCheck(null); };

  const runCheck = async () => {
    if (!f.articleHtml || words < 1) { setErrors((e) => ({ ...e, articleHtml: 'Paste your article first.' })); return; }
    setChecking(true);
    try {
      const { data } = await api.post('/content-check', {
        listingId: id, articleHtml: f.articleHtml, anchorText: f.anchorText.trim() || undefined, targetUrl: f.targetUrl.trim() || undefined, topic: topic || undefined,
      });
      setCheck(data);
    } catch (e2) {
      setCheck({ error: e2.response?.data?.message || 'Could not check the article.' });
    }
    setChecking(false);
  };

  const sellsInsertion = listing?.linkInsertionPrice > 0;
  const insertion = product === 'link_insertion' && sellsInsertion;
  const switchProduct = (p) => { setProduct(p); setCoupon(null); setErrors({}); setFormError(''); };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!f.targetUrl.trim()) err.targetUrl = 'Add the page your link should point to.';
    if (!f.anchorText.trim()) err.anchorText = 'Add the anchor text.';
    if (!insertion && f.contentSource === 'buyer' && !f.articleHtml && !f.articleLink.trim()) err.articleHtml = 'Paste your article, or share a link to it.';
    if (!insertion && f.contentSource === 'buyer' && f.articleHtml && words < 50) err.articleHtml = `The article looks too short (${words} words). Paste the full article.`;
    if (!insertion && f.contentSource === 'seller' && f.contentNotes.trim().length < 20) err.contentNotes = 'Tell the publisher what to write about (at least 20 characters).';
    setErrors(err);
    if (Object.keys(err).length) {
      document.getElementById(Object.keys(err)[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSending(true);
    try {
      const body = {
        listingId: id,
        product: insertion ? 'link_insertion' : 'guest_post',
        ...(insertion ? { insertPage: f.insertPage.trim() || undefined } : { contentSource: f.contentSource }),
        targetUrl: f.targetUrl.trim(),
        anchorText: f.anchorText.trim(),
        contentNotes: f.contentNotes.trim() || undefined,
        clientName: f.clientName.trim() || undefined,
        projectId: projectId || undefined,
        ...(!insertion && f.contentSource === 'buyer' ? { articleHtml: f.articleHtml || undefined, articleLink: f.articleLink.trim() || undefined } : {}),
        ...(coupon ? { couponCode: coupon.code } : {}),
        ...(topic ? { topic } : {}),
      };
      const { data } = await api.post('/orders', body);
      refreshLists();
      router.push(`/orders/${data._id}`);
    } catch (e2) {
      const message = e2.response?.data?.message || 'Could not place the order. Please try again.';
      const field = e2.response?.data?.field;
      if (field && ['targetUrl', 'anchorText', 'articleHtml', 'articleLink', 'contentNotes', 'clientName', 'insertPage', 'topic'].includes(field)) setErrors({ [field]: message });
      else setFormError(message);
      setSending(false);
    }
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p className="text-[15px] text-ink-soft">{loadError}</p>
        <Button href="/sites" variant="secondary" className="mt-4">Find another site</Button>
      </div>
    );
  }
  if (!listing) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 size={26} className="animate-spin text-brand-500" /></div>;

  const away = listing.seller?.vacation;
  const topics = RESTRICTED_TOPICS.filter((t) => listing.allowed?.[t.key]);
  const extra = topicExtra(listing, topic);
  const price = productPrice(listing, insertion ? 'link_insertion' : 'guest_post') + extra;
  const writes = !insertion && f.contentSource === 'seller';
  const days = (listing.turnaroundDays ?? 3) + (writes ? 2 : 0);
  const forOthers = user && user.role !== 'buyer';

  const choice = (value, Icon, title, text) => (
    <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${f.contentSource === value ? 'border-brand-500 bg-brand-50' : 'border-line bg-surface hover:bg-canvas'}`}>
      <input type="radio" name="contentSource" value={value} checked={f.contentSource === value} onChange={() => set('contentSource', value)} className="mt-1 accent-brand-600" />
      <span>
        <span className="flex items-center gap-1.5 text-[14px] font-semibold text-ink"><Icon size={15} /> {title}</span>
        <span className="mt-0.5 block text-[12px] text-ink-soft">{text}</span>
      </span>
    </label>
  );

  return (
    <div className="mx-auto max-w-6xl pb-20">
      <Link href={`/sites/${listing.domain}`} className="mb-5 inline-flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> Back to {listing.domain}
      </Link>
      <h1 className="text-2xl font-medium tracking-tight text-ink">Order a {insertion ? 'link insertion' : 'guest post'} on {listing.domain}</h1>
      <p className="mt-1 text-[14px] text-ink-soft">
        {insertion
          ? 'The publisher adds your link to an article that is already live on their site. No article needed.'
          : 'Fill in this one form. The publisher gets everything at once and publishes your post.'}
      </p>

      {sellsInsertion && (
        <div className="mt-4 inline-flex rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-card)]" role="tablist" aria-label="What to order">
          {[['guest_post', 'Guest post', listing.price], ['link_insertion', 'Link insertion', listing.linkInsertionPrice]].map(([v, label, p]) => (
            <button key={v} type="button" role="tab" aria-selected={(insertion ? 'link_insertion' : 'guest_post') === v} onClick={() => switchProduct(v)}
              className={`rounded-lg px-4 py-1.5 text-[13px] font-semibold ${(insertion ? 'link_insertion' : 'guest_post') === v ? 'bg-brand-600 text-on-brand' : 'text-ink-soft hover:text-ink'}`}>
              {label} · {money(p)}
            </button>
          ))}
        </div>
      )}

      <AwayNotice vacation={away} className="mt-5" />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <form id="order-form" onSubmit={submit} noValidate className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          {!insertion && <div className="grid gap-2 sm:grid-cols-2">
            {choice('buyer', FileText, 'I have the article', 'Paste it below (formatting from Word or Google Docs is kept).')}
            {choice('seller', PenLine, 'The publisher writes it', `Tell them the topic. Adds about 2 days.`)}
          </div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target URL" required htmlFor="targetUrl" error={errors.targetUrl} hint="The page your link points to">
              <Input id="targetUrl" value={f.targetUrl} onChange={(e) => set('targetUrl', e.target.value)} placeholder="https://yoursite.com/page" error={errors.targetUrl} />
            </Field>
            <Field label="Anchor text" required htmlFor="anchorText" error={errors.anchorText} hint="The clickable words of your link">
              <Input id="anchorText" value={f.anchorText} onChange={(e) => set('anchorText', e.target.value)} maxLength={200} placeholder="e.g. project management software" error={errors.anchorText} />
            </Field>
          </div>

          {insertion && (
            <Field label="Article to add your link to (optional)" htmlFor="insertPage" error={errors.insertPage} hint={`A page that is already live on ${listing.domain}. Leave empty and the publisher picks a relevant one.`}>
              <Input id="insertPage" value={f.insertPage} onChange={(e) => set('insertPage', e.target.value)} placeholder={`https://${listing.domain}/an-article`} error={errors.insertPage} />
            </Field>
          )}

          {!insertion && !writes && (
            <Field label="Your article" required htmlFor="articleHtml" error={errors.articleHtml} hint={listing.contentRules ? `Publisher’s rules: ${listing.contentRules}` : 'Include your link in the text, or the publisher adds it using the target URL and anchor above.'}>
              <ArticleEditor id="articleHtml" value={f.articleHtml} onChange={(html, meta) => { set('articleHtml', html); setWords(meta.words); }} error={errors.articleHtml} />
              {!showLink ? (
                <button type="button" onClick={() => setShowLink(true)} className="mt-2 text-[13px] font-medium text-brand-700 hover:underline">Or share a link to the article instead</button>
              ) : (
                <div className="mt-3">
                  <Input id="articleLink" value={f.articleLink} onChange={(e) => set('articleLink', e.target.value)} placeholder="https://docs.google.com/document/…" aria-label="Link to the article" error={errors.articleLink} />
                  {errors.articleLink && <p className="mt-1 text-[12px] font-medium text-danger">{errors.articleLink}</p>}
                </div>
              )}
            </Field>
          )}

          <Field
            label={writes ? 'What should the article be about?' : 'Notes for the publisher'}
            required={writes}
            htmlFor="contentNotes"
            error={errors.contentNotes}
            hint={writes && listing.contentRules ? `Publisher’s rules: ${listing.contentRules}` : undefined}
          >
            <Textarea id="contentNotes" value={f.contentNotes} onChange={(e) => set('contentNotes', e.target.value)} maxLength={5000} placeholder={writes ? 'Topic, angle, word count, keywords to use…' : insertion ? 'A sentence to put the link in, or anything else the publisher should know (optional)' : 'Anything else the publisher should know (optional)'} error={errors.contentNotes} />
          </Field>

          {topics.length > 0 && (
            <Field label="Is it about a special topic?" htmlFor="topic" error={errors.topic} hint="Some topics cost extra on this site. Choose it if your post is about one of them.">
              <Select id="topic" value={topic} onChange={(e) => chooseTopic(e.target.value)}>
                <option value="">No, a normal topic</option>
                {topics.map((t) => {
                  const x = topicExtra(listing, t.key);
                  return <option key={t.key} value={t.key}>{t.label}{x > 0 ? ` (+${money(x)})` : ''}</option>;
                })}
              </Select>
            </Field>
          )}

          {!insertion && !writes && f.articleHtml && (
            <div className="rounded-xl border border-line bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-semibold text-ink">Check your article</p>
                <Button type="button" size="sm" variant="secondary" onClick={runCheck} loading={checking}><ScanText size={14} /> {check ? 'Check again' : 'Check it now'}</Button>
              </div>
              <p className="mt-1 text-[12.5px] text-ink-soft">Length, links, keyword stuffing, topics, copied or machine-written text. Only warnings: you can still order.</p>
              {check?.error && <p className="mt-3 text-[13px] text-danger">{check.error}</p>}
              {check && !check.error && (
                <div className="mt-3 space-y-2">
                  <FindingList findings={check.findings} />
                  <CheckStats stats={check.stats} />
                </div>
              )}
            </div>
          )}

          <ProjectSelect info={agency} value={projectId} onChange={setProjectId} />

          <Field label={agency ? 'Client name (optional)' : 'Client or project (optional)'} htmlFor="clientName" hint={agency && projectId ? 'Leave empty to use the project’s client name.' : forOthers ? 'Ordering for a client? Only you and our team see this; the publisher doesn’t.' : 'For your own records. The publisher doesn’t see it.'}>
            <Input id="clientName" value={f.clientName} onChange={(e) => set('clientName', e.target.value)} maxLength={120} placeholder="e.g. Acme Ltd – March campaign" />
          </Field>
        </form>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <p className="text-[15px] font-semibold text-ink">{listing.domain}</p>
            <p className="mt-1 text-[13px] text-ink-soft">DR {listing.dr || '–'} · DA {listing.da || '–'} · {compact(listing.traffic)} traffic · {listing.linkType === 'nofollow' ? 'nofollow' : 'dofollow'}</p>
            <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
              <span className="text-[14px] text-ink-soft">Price</span>
              <span className="text-right">
                {(coupon || agencyOff(agency, coupon ? coupon.total : price) > 0) && <span className="block text-[13px] tabular-nums text-ink-faint line-through">{money(price)}</span>}
                <span className="text-2xl font-bold tabular-nums text-ink">{money((coupon ? coupon.total : price) - agencyOff(agency, coupon ? coupon.total : price))}</span>
              </span>
            </div>
            <AgencyDiscountLine info={agency} amount={coupon ? coupon.total : price} className="mt-2" />
            {extra > 0 && <p className="mt-2 text-[12.5px] text-ink-soft">Includes {money(extra)} for the {RESTRICTED_TOPICS.find((t) => t.key === topic)?.label.toLowerCase()} topic.</p>}
            <div className="mt-3"><CouponField body={{ listingIds: [listing._id], product: insertion ? 'link_insertion' : 'guest_post', ...(topic ? { topic } : {}) }} applied={coupon} onApply={setCoupon} /></div>
            <ul className="mt-4 space-y-2 text-[13px] text-ink-soft">
              <li className="flex gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-brand-600" /> {insertion ? 'Added' : 'Published'} within about {days} day{days === 1 ? '' : 's'}</li>
              <li className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand-600" /> We check your link when it goes live, then every month</li>
            </ul>
            {formError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{formError}</p>}
            <Button type="submit" form="order-form" size="lg" className="mt-4 w-full" loading={sending} disabled={!!away}><Send size={16} /> Place order</Button>
            <p className="mt-3 text-[12px] text-ink-faint">
              By placing the order you agree to our <Link href="/terms" target="_blank" className="font-medium text-brand-700 hover:underline">Terms</Link> and{' '}
              <Link href="/refund-policy" target="_blank" className="font-medium text-brand-700 hover:underline">Refund Policy</Link>.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default PlaceOrder;
