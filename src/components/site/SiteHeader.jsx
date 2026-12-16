'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Star, TrendingUp, Search, Link2, Newspaper, Dices, Leaf, Bitcoin, PanelsTopLeft, Zap,
  Menu, X, ChevronDown, ChevronRight, LayoutGrid, User, LogOut, ShoppingBag, Layers, ShieldCheck,
  ShoppingCart, Heart, BellRing, Boxes, FileText, Megaphone, MapPin, ScanSearch, GitCompareArrows,
  Gauge, ArrowRight, Sparkles, Bitcoin as Crypto, BadgeDollarSign, Trophy, Store, Network, UserRound, MessagesSquare, Globe2, MessageCircle,
} from 'lucide-react';
import Flag from '@/components/ui/Flag';
import Badge from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';
import useSession from '@/lib/useSession';
import useBuyerLists from '@/lib/buyerLists';
import { GUEST_POST_LISTS } from '@/data/siteLists';
import { MANUAL_KINDS } from '@/data/linkKinds';
import BRAND from '@/data/brand';
import Logo from '@/components/ui/Logo';
import ThemeToggle from '@/components/theme/ThemeToggle';

// The public header: a dismissible announcement bar, a glassy bar that
// shrinks as you scroll, pill menus that open floating mega menus (with a
// featured card each), quick search, the theme switch, cart and account.

const LIST_ICONS = {
  star: Star, trending: TrendingUp, search: Search, link: Link2, newspaper: Newspaper,
  dice: Dices, leaf: Leaf, bitcoin: Bitcoin, layout: PanelsTopLeft, zap: Zap, network: Network,
};

const MANUAL_ICONS = { profile: UserRound, forum: MessagesSquare, web2: Globe2, comment: MessageCircle };

const MENUS = [
  { id: 'sites', label: 'Sites', match: (p) => p === '/sites' || (p.startsWith('/sites/') && !p.startsWith('/sites/niche') && !p.startsWith('/sites/country')) },
  { id: 'niches', label: 'Niches', match: (p) => p.startsWith('/sites/niche') },
  { id: 'countries', label: 'Countries', match: (p) => p.startsWith('/sites/country') },
  { id: 'services', label: 'Services', match: (p) => p.startsWith('/services') },
  { id: 'packages', label: 'Packages', match: (p) => p.startsWith('/packages') },
  { id: 'tools', label: 'Tools', match: (p) => p.startsWith('/tools') || p.startsWith('/compare') },
];

// Items without href are shown as "Soon". What is on sale comes from the
// admin's services and packages (server/services.js getServiceMenu).
const servicesMenu = (services) => [
  {
    title: 'Link building',
    items: [
      { label: 'All services', href: '/services', icon: Sparkles, note: 'Everything we offer' },
      { label: 'Guest posts', href: '/sites', icon: FileText, note: 'Articles on real publisher sites' },
      { label: 'Niche edits', href: '/services/niche-edits', icon: Link2, note: 'Your link in an existing article' },
      { label: 'Link packages', href: '/packages', icon: Boxes, note: 'Our team picks the sites' },
      { label: 'Crypto guest posts', href: '/sites/crypto', icon: Crypto, note: 'Crypto and Web3 friendly sites' },
      { label: 'PBN links', href: '/sites/pbn', icon: Network, note: 'Private blog network sites' },
    ],
  },
  {
    title: 'Manual link building',
    items: MANUAL_KINDS.map((k) => ({ label: k.label, href: `/sites/${k.slug}`, icon: MANUAL_ICONS[k.key], note: k.note })),
  },
  {
    title: 'PR & local SEO',
    items: [
      { label: 'Press releases', icon: Megaphone, ...(services.kinds.press_release ? { href: '/services/press-releases', note: 'Written and sent to news sites' } : {}) },
      { label: 'Local citations', icon: MapPin, ...(services.kinds.citations ? { href: '/services/local-citations', note: 'Business listings by country' } : {}) },
    ],
  },
];

const packagesMenu = (services) => {
  const link = (p) => ({ label: p.name, href: p.href, icon: p.niche ? Layers : Trophy });
  const authority = services.packages.filter((p) => !p.niche).map(link);
  const niche = services.packages.filter((p) => p.niche).map(link);
  return [
    { title: 'Link packages', items: authority.length ? [...authority, { label: 'All packages', href: '/packages', icon: Boxes }] : [{ label: 'Authority link packages', icon: Trophy }] },
    { title: 'Niche bundles', items: niche.length ? niche : [{ label: 'Niche bundles', icon: Layers }] },
    {
      title: 'Pick sites yourself',
      items: [
        { label: 'DR 50+ sites', href: '/sites?minDR=50', icon: Gauge },
        { label: 'DR 70+ sites', href: '/sites?minDR=70', icon: Gauge },
        { label: 'Under $100', href: '/sites?maxPrice=100', icon: BadgeDollarSign },
      ],
    },
  ];
};
const NO_SERVICES = { kinds: {}, packages: [], countries: [] };

const TOOLS = [
  {
    title: 'For buyers',
    items: [
      { label: 'Publisher list with filters', href: '/sites', icon: LayoutGrid, note: 'Every site, every number' },
      { label: 'Bulk domain checker', href: '/tools/domain-checker', icon: ScanSearch, note: 'Paste domains, see which we sell' },
      { label: 'Compare sites', href: '/compare', icon: GitCompareArrows, note: 'Side by side' },
      { label: 'Saved searches & alerts', href: '/saved-searches', icon: BellRing, note: 'Hear about new sites first' },
    ],
  },
  {
    title: 'Free SEO tools',
    items: [
      { label: 'Website authority checker', href: '/tools/authority-checker', icon: Gauge, note: 'Authority and age, 20 at a time' },
      { label: 'Dofollow link checker', href: '/tools/link-checker', icon: Link2, note: 'Is the link there, and dofollow?' },
      { label: 'Blog', href: '/blog', icon: Newspaper, note: 'Guides on link building' },
    ],
  },
];

// The card on the right of each mega menu.
const FEATURE = {
  sites: { eyebrow: 'Premium', title: 'DR 70+ publishers', text: 'Top-tier sites with real organic traffic, checked by our team.', href: '/sites/premium', cta: 'See premium sites' },
  niches: { eyebrow: 'By topic', title: 'Every niche, A to Z', text: 'From SaaS to plumbing, with sub-niches for a perfect fit.', href: '/sites/niche', cta: 'Browse niches' },
  countries: { eyebrow: 'By market', title: 'Reach local readers', text: 'Sites by home market or top traffic country, with real flags.', href: '/sites/country', cta: 'Browse countries' },
  services: { eyebrow: 'Done for you', title: 'Link packages', text: 'Choose a size and our team picks sites that match it.', href: '/packages', cta: 'See packages' },
  packages: { eyebrow: 'No article needed', title: 'Niche edits', text: 'Your link added to articles that are already live.', href: '/services/niche-edits', cta: 'See niche edits' },
  tools: { eyebrow: 'Free', title: 'Bulk domain checker', text: 'Paste up to 500 domains and see which sell guest posts here.', href: '/tools/domain-checker', cta: 'Check domains' },
};

const MenuLink = ({ item, onNavigate }) => {
  const Icon = item.icon || ChevronRight;
  const body = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${item.href ? 'bg-brand-50 text-brand-700 group-hover:bg-brand-600 group-hover:text-on-brand' : 'bg-line-soft text-ink-faint'}`}>
        <Icon size={16} />
      </span>
      <span className="min-w-0">
        <span className={`flex items-center gap-2 text-sm font-semibold ${item.href ? 'text-ink' : 'text-ink-faint'}`}>{item.label} {!item.href && <Badge>Soon</Badge>}</span>
        {item.note && <span className="block text-[12px] text-ink-faint">{item.note}</span>}
      </span>
    </>
  );
  return item.href ? (
    <Link href={item.href} onClick={onNavigate} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-line-soft">{body}</Link>
  ) : (
    <span className="-mx-2 flex items-center gap-3 px-2 py-2">{body}</span>
  );
};

const LinkColumns = ({ groups, onNavigate }) => (
  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
    {groups.map((g) => (
      <div key={g.title}>
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-accent-600">{g.title}</p>
        <div className="space-y-0.5">
          {g.items.map((item) => <MenuLink key={item.label} item={item} onNavigate={onNavigate} />)}
        </div>
      </div>
    ))}
  </div>
);

const FeatureCard = ({ id, onNavigate }) => {
  const f = FEATURE[id];
  if (!f) return null;
  return (
    <Link href={f.href} onClick={onNavigate} className="bg-aurora grain group relative isolate hidden overflow-hidden rounded-xl p-6 text-white lg:flex lg:flex-col">
      <span aria-hidden="true" className="absolute -bottom-16 -right-16 -z-10 h-44 w-44 rounded-full border border-white/10" />
      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-accent-300">{f.eyebrow}</span>
      <span className="mt-3 font-display text-2xl leading-tight">{f.title}</span>
      <span className="mt-2 text-[13px] leading-relaxed text-mist/75">{f.text}</span>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-medium text-mist underline-offset-4 group-hover:underline">{f.cta} <ArrowRight size={15} className="transition group-hover:translate-x-1" /></span>
    </Link>
  );
};

const SitesPanel = ({ onNavigate }) => (
  <div>
    <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
      {GUEST_POST_LISTS.map((l) => {
        const Icon = LIST_ICONS[l.icon] || Star;
        return (
          <Link key={l.slug} href={`/sites/${l.slug}`} onClick={onNavigate} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-line-soft">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-on-brand"><Icon size={16} /></span>
            <span className="text-sm font-medium text-ink">{l.menuTitle}</span>
          </Link>
        );
      })}
    </div>
    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-sm font-semibold">
      <Link href="/sites" onClick={onNavigate} className="inline-flex items-center gap-1 text-brand-700 hover:underline">All publishers <ChevronRight size={14} /></Link>
      <Link href="/sites/country" onClick={onNavigate} className="inline-flex items-center gap-1 text-brand-700 hover:underline">Sites by country <ChevronRight size={14} /></Link>
      <Link href="/sites/niche" onClick={onNavigate} className="inline-flex items-center gap-1 text-brand-700 hover:underline">Sites by niche <ChevronRight size={14} /></Link>
    </div>
  </div>
);

// Top-level niches grouped A-Z.
const NichesPanel = ({ niches, onNavigate }) => {
  const groups = {};
  niches.forEach((n) => {
    const letter = n.name[0].toUpperCase();
    (groups[letter] = groups[letter] || []).push(n);
  });
  return (
    <div>
      <div className="columns-2 gap-8 md:columns-4 lg:columns-5">
        {Object.keys(groups).sort().map((letter) => (
          <div key={letter} className="mb-3 break-inside-avoid">
            <p className="mb-1 text-[12px] font-bold text-accent-600">{letter}</p>
            {groups[letter].map((n) => (
              <Link key={n.slug} href={`/sites/niche/${n.slug}`} onClick={onNavigate} className="block py-0.5 text-[13px] text-ink-soft hover:text-brand-700">
                {n.name}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <Link href="/sites/niche" onClick={onNavigate} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
        All niches and sub-niches <ChevronRight size={14} />
      </Link>
    </div>
  );
};

const CountriesPanel = ({ countries, continents, onNavigate }) => {
  const withSites = continents.filter((c) => countries.some((x) => x.continent === c.id));
  const [tab, setTab] = useState(withSites[0]?.id);
  const shown = countries.filter((c) => c.continent === tab);
  return (
    <div className="flex flex-col gap-4 md:flex-row md:gap-8">
      <div role="tablist" aria-label="Continents" className="flex gap-1 overflow-x-auto md:w-44 md:flex-col md:overflow-visible">
        {withSites.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            onClick={() => setTab(c.id)}
            onMouseEnter={() => setTab(c.id)}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium ${tab === c.id ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-line-soft'}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="flex-1">
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((c) => (
            <Link key={c.code} href={`/sites/country/${c.slug}`} onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-ink-soft hover:bg-line-soft hover:text-ink">
              <Flag code={c.code} name={c.name} />
              {c.name}
            </Link>
          ))}
        </div>
        <Link href="/sites/country" onClick={onNavigate} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          All countries <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  );
};

const accountLinks = (user) => {
  if (!user) return [];
  const links = [
    { label: user.role === 'seller' ? 'My sales' : 'My orders', href: '/orders', icon: ShoppingBag },
    { label: 'Packages & services', href: '/service-orders', icon: Boxes },
    { label: 'Cart', href: '/cart', icon: ShoppingCart },
    { label: 'Saved sites', href: '/saved', icon: Heart },
    { label: 'Saved searches', href: '/saved-searches', icon: BellRing },
  ];
  if (user.role === 'seller') links.unshift({ label: 'Dashboard', href: '/dashboard', icon: LayoutGrid });
  if (user.role === 'seller' || user.role === 'admin') {
    links.push({ label: 'My websites', href: '/my-listings', icon: Layers });
  }
  if (user.role === 'buyer') links.push({ label: 'Start selling', href: '/start-selling', icon: Store });
  links.push({ label: 'Account settings', href: '/profile', icon: User });
  if (user.role === 'admin') links.push({ label: 'Admin', href: '/admin', icon: ShieldCheck });
  return links;
};


// A thin line on top of every public page. Its text is edited in Admin →
// Announcement bar (Module 12); closing it is remembered until the message
// changes.
const PromoBar = () => {
  const [a, setA] = useState(null);
  useEffect(() => {
    let stopped = false;
    fetch('/api/announcement').then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (stopped || !data?.enabled) return;
      try { if (localStorage.getItem(`promo-dismissed-${data.version}`)) return; } catch { /* storage blocked */ }
      setA(data);
    }).catch(() => {});
    return () => { stopped = true; };
  }, []);
  if (!a) return null;
  const close = () => {
    try { localStorage.setItem(`promo-dismissed-${a.version}`, '1'); } catch { /* storage blocked */ }
    setA(null);
  };
  const external = /^https?:/.test(a.href || '');
  const inner = (
    <>
      {a.label && <span className="font-semibold text-white">{a.label}</span>} {a.text}{' '}
      {a.linkText && <span className="hidden font-semibold text-accent-300 underline-offset-4 group-hover:underline sm:inline">{a.linkText}</span>}
      {a.href && <ArrowRight size={13} className="ml-1 inline transition group-hover:translate-x-0.5" />}
    </>
  );
  return (
    <div className="bg-aurora relative z-[51] text-[13px] text-mist/90">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-center gap-2 px-10 sm:px-6">
        <Sparkles size={14} className="shrink-0 text-accent-300" aria-hidden="true" />
        {a.href
          ? (external
            ? <a href={a.href} target="_blank" rel="noopener noreferrer" className="group truncate">{inner}</a>
            : <Link href={a.href} className="group truncate">{inner}</Link>)
          : <span className="truncate">{inner}</span>}
        <button type="button" onClick={close} aria-label="Hide this message" className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-mist/70 hover:bg-white/10 hover:text-white sm:right-4">
          <X size={14} />
        </button>
      </div>
    </div>
  );
};

// A search box that opens from the header and goes to the publisher list.
const QuickSearch = () => {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const router = useRouter();
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const submit = (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim();
    setOpen(false);
    router.push(q ? `/sites?q=${encodeURIComponent(q)}` : '/sites');
  };
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Search publishers" title="Search publishers" className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-line-soft hover:text-ink">
        <Search size={18} />
      </button>
      {open && (
        <form onSubmit={submit} role="search" className="menu-in absolute right-0 top-[calc(100%+10px)] w-80 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-pop)]">
          <label className="sr-only" htmlFor="quick-search">Search by website or niche</label>
          <div className="flex items-center gap-2 rounded-xl bg-canvas px-3">
            <Search size={16} className="text-ink-faint" />
            <input id="quick-search" name="q" autoFocus placeholder="Website or niche…" className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-faint" />
            <kbd className="rounded-md border border-line px-1.5 text-[11px] text-ink-faint">Enter</kbd>
          </div>
        </form>
      )}
    </div>
  );
};

const SiteHeader = ({ taxonomy, services = NO_SERVICES }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useSession();
  const lists = useBuyerLists();
  const cartCount = user ? lists.cart.size : 0;
  const [open, setOpen] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef(null);
  const hoverAt = useRef(0);
  const accountRef = useRef(null);

  // Close everything after navigating.
  useEffect(() => {
    setOpen(null);
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(null);
        setAccountOpen(false);
        setMobileOpen(false);
      }
    };
    const onDown = (e) => { if (!accountRef.current?.contains(e.target)) setAccountOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  // A soft shadow once the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const hoverOpen = (id) => {
    clearTimeout(closeTimer.current);
    if (open !== id) hoverAt.current = Date.now();
    setOpen(id);
  };
  // A click right after the hover opened the menu should not close it again.
  const clickMenu = (id) => {
    if (open === id && Date.now() - hoverAt.current > 400) setOpen(null);
    else setOpen(id);
  };
  const hoverClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 150);
  };
  const done = () => {
    setOpen(null);
    setMobileOpen(false);
  };

  const panel = (id) => {
    switch (id) {
      case 'sites': return <SitesPanel onNavigate={done} />;
      case 'niches': return <NichesPanel niches={taxonomy.niches} onNavigate={done} />;
      case 'countries': return <CountriesPanel countries={taxonomy.countries} continents={taxonomy.continents} onNavigate={done} />;
      case 'services': return <LinkColumns groups={servicesMenu(services)} onNavigate={done} />;
      case 'packages': return <LinkColumns groups={packagesMenu(services)} onNavigate={done} />;
      case 'tools': return <LinkColumns groups={TOOLS} onNavigate={done} />;
      default: return null;
    }
  };

  const logout = () => {
    signOut();
    router.push('/');
  };

  return (
    <>
      <PromoBar />
      {/* No backdrop-filter: it would trap the fixed phone menu inside. */}
      <header className={`sticky top-0 z-50 border-b border-line bg-page transition-shadow duration-300 ${scrolled ? 'shadow-[var(--shadow-card)]' : ''}`} onMouseLeave={hoverClose}>
        <div className={`mx-auto flex max-w-7xl items-center gap-3 px-4 transition-[height] duration-300 sm:gap-6 sm:px-6 ${scrolled ? 'h-16' : 'h-[72px]'}`}>
          <Link href="/" className="flex shrink-0 items-center transition hover:-rotate-1" aria-label={`${BRAND.name} home`}>
            <span className="sm:hidden"><Logo size="sm" /></span>
            <span className="hidden sm:inline-flex"><Logo size="md" /></span>
          </Link>
          <span aria-hidden="true" className="hidden h-6 w-px bg-line lg:block" />

          <nav aria-label="Main" className="hidden flex-1 items-center gap-1 lg:flex">
            {MENUS.map((m) => {
              const isOpen = open === m.id;
              const here = m.match(pathname);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-expanded={isOpen}
                  onMouseEnter={() => hoverOpen(m.id)}
                  onClick={() => clickMenu(m.id)}
                  className={`group relative inline-flex h-10 items-center gap-1 px-3 text-[14px] font-medium transition-colors ${isOpen || here ? 'text-ink' : 'text-ink-soft hover:text-ink'}`}
                >
                  {m.label}
                  <ChevronDown size={14} className={`text-ink-faint transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                  {/* A thin green line slides in under the open or current menu */}
                  <span aria-hidden="true" className={`absolute inset-x-3 bottom-0.5 h-px origin-left bg-brand-600 transition-transform duration-300 ${isOpen || here ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} />
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2" onMouseEnter={hoverClose}>
            <span className="hidden sm:inline-flex"><QuickSearch /></span>
            <span className="hidden sm:inline-flex"><ThemeToggle /></span>
            {user && (
              <Link href="/cart" aria-label={`Cart${cartCount ? ` (${cartCount})` : ''}`} title="Cart" className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-line-soft hover:text-ink">
                <ShoppingCart size={19} />
                {cartCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-brand-600 px-1 text-center text-[10px] font-semibold leading-[18px] text-on-brand ring-2 ring-page">{cartCount > 99 ? '99+' : cartCount}</span>
                )}
              </Link>
            )}
            {user ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-expanded={accountOpen}
                  className="flex items-center gap-2 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2.5 text-sm font-medium text-ink transition hover:border-brand-300"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 font-display text-[13px] text-on-brand">
                    {user.name?.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
                  <ChevronDown size={14} />
                </button>
                {accountOpen && (
                  <div className="menu-in absolute right-0 top-[calc(100%+10px)] w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-pop)]">
                    {accountLinks(user).map(({ label, href, icon: Icon }) => (
                      <Link key={href} href={href} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-ink-soft hover:bg-line-soft hover:text-ink">
                        <Icon size={16} /> {label}
                      </Link>
                    ))}
                    <button type="button" onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-ink-soft hover:bg-line-soft hover:text-ink">
                      <LogOut size={16} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login" className="hidden px-2 py-2 text-sm font-medium text-ink-soft transition hover:text-ink sm:inline">Sign in</Link>
                <Link href="/register" className={buttonClass({ size: 'sm', className: 'group h-9' })}>
                  Get started <ArrowRight size={14} className="hidden transition group-hover:translate-x-0.5 sm:inline" />
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-ink hover:bg-line-soft lg:hidden"
            >
              <Menu size={20} />
            </button>
          </div>
        </div>

        {open && (
          <div className="absolute left-1/2 top-full hidden w-[min(1120px,calc(100vw-2rem))] -translate-x-1/2 pt-2 lg:block" onMouseEnter={() => hoverOpen(open)}>
            <div className="menu-in max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-7 shadow-[var(--shadow-pop)]">
              <div className="grid gap-6 lg:grid-cols-[1fr_270px]">
                <div>{panel(open)}</div>
                <FeatureCard id={open} onNavigate={done} />
              </div>
            </div>
          </div>
        )}

        {/* Phone and tablet menu */}
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] flex flex-col bg-surface lg:hidden">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <span className="font-display text-xl text-ink">Menu</span>
              <ThemeToggle className="ml-auto mr-1" />
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-line-soft">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              <form action="/sites" method="get" role="search" className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-canvas px-3">
                <Search size={16} className="text-ink-faint" />
                <label className="sr-only" htmlFor="m-search">Search by website or niche</label>
                <input id="m-search" name="q" placeholder="Search websites or niches…" className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-faint" />
              </form>
              <Link href="/sites" onClick={done} className="flex items-center gap-2 border-b border-line py-3.5 text-base font-semibold text-ink">
                <LayoutGrid size={18} className="text-brand-600" /> All publishers
              </Link>
              {MENUS.map((m) => (
                <div key={m.id} className="border-b border-line">
                  <button
                    type="button"
                    aria-expanded={mobileSection === m.id}
                    onClick={() => setMobileSection(mobileSection === m.id ? null : m.id)}
                    className="flex w-full items-center justify-between py-3.5 text-base font-semibold text-ink"
                  >
                    {m.label}
                    <ChevronDown size={18} className={`text-ink-faint transition-transform ${mobileSection === m.id ? 'rotate-180' : ''}`} />
                  </button>
                  {mobileSection === m.id && <div className="pb-4">{panel(m.id)}</div>}
                </div>
              ))}
              {user ? (
                <div className="py-3">
                  {accountLinks(user).map(({ label, href, icon: Icon }) => (
                    <Link key={href} href={href} onClick={done} className="flex items-center gap-2.5 py-2.5 text-base text-ink-soft">
                      <Icon size={18} /> {label}
                    </Link>
                  ))}
                  <button type="button" onClick={logout} className="flex items-center gap-2.5 py-2.5 text-base text-ink-soft">
                    <LogOut size={18} /> Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 py-4">
                  <Link href="/login" onClick={done} className={buttonClass({ variant: 'secondary' })}>Sign in</Link>
                  <Link href="/register" onClick={done} className={buttonClass()}>Get started</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
};

export default SiteHeader;
