// What a listing sells. Most are guest posts; manual link building sells
// single links on a site instead: a profile, a forum post, a Web 2.0 blog
// post or a blog comment. Manual listings have their own pages
// (/sites/<slug>) and the "Manual link building" column of the Services
// menu, and stay out of the guest post lists, filters and packages.

export const MANUAL_KINDS = [
  { key: 'profile', label: 'Profile creation', slug: 'profile-creation', note: 'Profile links on authority sites', title: 'Profile creation links', description: 'Profile backlinks on high-authority websites, created by our team.' },
  { key: 'forum', label: 'Forum links', slug: 'forum-links', note: 'Links in forum posts and threads', title: 'Forum backlinks', description: 'Your link in relevant forum posts and threads.' },
  { key: 'web2', label: 'Web 2.0', slug: 'web-2-0', note: 'Posts on Web 2.0 blogs', title: 'Web 2.0 backlinks', description: 'Articles with your link on Web 2.0 blog platforms.' },
  { key: 'comment', label: 'Comment links', slug: 'comment-links', note: 'Links in blog comments', title: 'Blog comment backlinks', description: 'Your link in comments on relevant blogs.' },
];

export const MANUAL_KIND_KEYS = MANUAL_KINDS.map((k) => k.key);
export const LINK_KINDS = ['guest_post', ...MANUAL_KIND_KEYS];
export const kindInfo = (key) => MANUAL_KINDS.find((k) => k.key === key) || null;

// A sheet tab's name -> its manual kind, or null for guest post tabs.
export const kindOfTabName = (name) => {
  const n = String(name || '');
  if (/profile/i.test(n)) return 'profile';
  if (/forum/i.test(n)) return 'forum';
  if (/web ?2\.0/i.test(n)) return 'web2';
  if (/comment/i.test(n)) return 'comment';
  return null;
};
