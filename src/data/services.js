// Services and packages (Module 8): what our team sells and delivers itself
// (or through partners), next to the marketplace. Shared by the admin forms,
// the public pages and the server's checks.

export const SERVICE_KINDS = ['link_package', 'press_release', 'citations'];

export const KIND_INFO = {
  link_package: {
    label: 'Link package',
    plural: 'Link packages',
    unit: 'link',
    units: 'links',
    path: '/packages',
    text: 'Guest posts or link insertions on sites our team picks to match the package.',
  },
  press_release: {
    label: 'Press release',
    plural: 'Press releases',
    unit: 'publication',
    units: 'publications',
    path: '/services/press-releases',
    text: 'Your news written and distributed to news sites.',
  },
  citations: {
    label: 'Local citations',
    plural: 'Local citations',
    unit: 'listing',
    units: 'listings',
    path: '/services/local-citations',
    text: 'Your business listed in directories for the country you choose.',
  },
};

// A count with the right word: "1 link", "10 listings".
export const unitText = (kind, n) => `${n} ${n === 1 ? KIND_INFO[kind]?.unit : KIND_INFO[kind]?.units}`;

export const MAX_OPTIONS = 6;
export const MAX_FEATURES = 12;
export const MAX_QUANTITY = 500;

// ---------- orders ----------

//   new -> in_progress -> delivered -> completed
//             ^  |           |
//             |  v           v (buyer asks for a fix)
//          needs_info     in_progress           ...or cancelled
export const SO_STATUSES = ['new', 'needs_info', 'in_progress', 'delivered', 'completed', 'cancelled'];
export const SO_OPEN = ['new', 'needs_info', 'in_progress', 'delivered'];
export const SO_LABEL = {
  new: 'Waiting for our team',
  needs_info: 'Details needed',
  in_progress: 'In progress',
  delivered: 'Delivered, please check',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
export const SO_ADMIN_LABEL = { ...SO_LABEL, new: 'New', needs_info: 'Waiting for the buyer', delivered: 'Buyer is checking' };
export const SO_TONE = {
  new: 'warning', needs_info: 'warning', in_progress: 'brand', delivered: 'brand', completed: 'success', cancelled: 'neutral',
};

// One delivered piece: a link, a news site or a directory listing.
export const ITEM_STATUSES = ['planned', 'submitted', 'live', 'problem'];
export const ITEM_LABEL = { planned: 'Planned', submitted: 'Submitted', live: 'Live', problem: 'Problem' };
export const ITEM_TONE = { planned: 'neutral', submitted: 'warning', live: 'success', problem: 'danger' };

// ---------- what the buyer fills in ----------

// type: text | url | email | textarea | article. `when` limits a field to
// one value of another field.
export const BRIEF_FIELDS = {
  link_package: [
    { key: 'notes', label: 'Anything we should know?', type: 'textarea', max: 5000, placeholder: 'Topics to write about, sites or countries you prefer, things to avoid…' },
  ],
  press_release: [
    { key: 'companyName', label: 'Company name', type: 'text', required: true, max: 120 },
    { key: 'website', label: 'Website', type: 'url', required: true },
    { key: 'writer', label: 'Who writes the press release?', type: 'choice', required: true, choices: [['buyer', 'I have it ready'], ['team', 'Your team writes it']] },
    { key: 'headline', label: 'Headline', type: 'text', required: true, max: 200, when: ['writer', 'buyer'] },
    { key: 'bodyHtml', label: 'Press release text', type: 'article', required: true, when: ['writer', 'buyer'] },
    { key: 'news', label: 'What is the news?', type: 'textarea', required: true, min: 20, max: 5000, when: ['writer', 'team'], placeholder: 'What happened, when, why it matters, a quote we may use and who said it…' },
    { key: 'contactName', label: 'Media contact name', type: 'text', required: true, max: 120, hint: 'Printed in the press release' },
    { key: 'contactEmail', label: 'Media contact email', type: 'email', required: true, hint: 'Printed in the press release' },
    { key: 'targetUrls', label: 'Links to include', type: 'textarea', max: 1000, hint: 'One per line, optional' },
    { key: 'notes', label: 'Anything else?', type: 'textarea', max: 3000 },
  ],
  citations: [
    { key: 'businessName', label: 'Business name', type: 'text', required: true, max: 120, hint: 'Exactly as it should appear everywhere' },
    { key: 'address', label: 'Street address', type: 'text', required: true, max: 200 },
    { key: 'city', label: 'City', type: 'text', required: true, max: 80 },
    { key: 'region', label: 'State or region', type: 'text', max: 80 },
    { key: 'postcode', label: 'Postcode', type: 'text', max: 20 },
    { key: 'phone', label: 'Phone', type: 'text', required: true, max: 40 },
    { key: 'website', label: 'Website', type: 'url', required: true },
    { key: 'email', label: 'Business email', type: 'email', required: true, hint: 'Shown in the listings' },
    { key: 'category', label: 'Business category', type: 'text', required: true, max: 120, placeholder: 'e.g. Dental clinic' },
    { key: 'hours', label: 'Opening hours', type: 'textarea', max: 500 },
    { key: 'description', label: 'Short description', type: 'textarea', required: true, min: 20, max: 1500 },
    { key: 'notes', label: 'Anything else?', type: 'textarea', max: 3000 },
  ],
};

export const fieldShown = (field, values) => !field.when || (values?.[field.when[0]] ?? '') === field.when[1];

// Starting points for the admin's "New service" form. Prices are left empty
// on purpose: nothing goes live until our team sets them.
export const TEMPLATES = [
  ...[50, 60, 70].map((dr) => ({
    key: `dr${dr}`,
    label: `DR ${dr}+ link package`,
    values: {
      kind: 'link_package', name: `DR ${dr}+ link package`, slug: `dr-${dr}-link-package`,
      summary: `Guest posts on real websites with Ahrefs DR ${dr} or higher, picked by our team.`,
      criteria: { product: 'guest_post', minDR: dr, articleIncluded: true, dofollow: true },
      features: [`Every site has Ahrefs DR ${dr}+`, 'Dofollow links', 'Article written for you', 'Every link checked when it goes live, then every month'],
      options: [5, 10, 20].map((q) => ({ name: `${q} links`, quantity: q, price: '', days: q * 2 + 4 })),
    },
  })),
  {
    key: 'niche',
    label: 'Niche bundle',
    values: {
      kind: 'link_package', name: '', slug: '', summary: 'Guest posts on websites about one topic, picked by our team.',
      criteria: { product: 'guest_post', minDR: 30, articleIncluded: true, dofollow: true, niches: [] },
      features: ['Only sites about your topic', 'Article written for you', 'Every link checked when it goes live, then every month'],
      options: [3, 6, 12].map((q) => ({ name: `${q} links`, quantity: q, price: '', days: q * 2 + 4 })),
    },
  },
  {
    key: 'pbn',
    label: 'PBN link package',
    values: {
      kind: 'link_package', name: 'PBN link package', slug: 'pbn-link-package', summary: 'Links from private blog network (PBN) sites, picked by our team.',
      criteria: { product: 'guest_post', dofollow: true, pbn: true, articleIncluded: true },
      features: ['Only PBN sites', 'Dofollow links', 'Article written for you', 'Every link checked when it goes live, then every month'],
      options: [5, 10, 20].map((q) => ({ name: `${q} links`, quantity: q, price: '', days: q + 4 })),
    },
  },
  {
    key: 'edits',
    label: 'Niche edit bundle',
    values: {
      kind: 'link_package', name: 'Niche edit bundle', slug: 'niche-edit-bundle', summary: 'Your link added to articles that are already live on relevant websites.',
      criteria: { product: 'link_insertion', minDR: 30, dofollow: true },
      features: ['No article needed', 'Links in articles that are already indexed', 'Every link checked when it goes live, then every month'],
      options: [5, 10].map((q) => ({ name: `${q} links`, quantity: q, price: '', days: q + 5 })),
    },
  },
  {
    key: 'press',
    label: 'Press release package',
    values: {
      kind: 'press_release', name: 'Press release distribution', slug: 'press-release-distribution', summary: 'Your news sent to news sites, with a report of every publication.',
      features: ['Report with a link to every publication', 'One round of changes before it goes out'],
      options: [['Starter', 50], ['Standard', 150], ['Premium', 300]].map(([name, quantity]) => ({ name, quantity, price: '', days: 7 })),
    },
  },
  {
    key: 'citations',
    label: 'Local citations',
    values: {
      kind: 'citations', name: 'Local citation building', slug: 'local-citation-building', summary: 'Your business added to directories for one country, with the same name, address and phone everywhere.',
      countries: [], features: ['Same business details everywhere', 'Report with a link to every listing'],
      options: [20, 40, 80].map((q) => ({ name: `${q} listings`, quantity: q, price: '', days: 14 })),
    },
  },
];
