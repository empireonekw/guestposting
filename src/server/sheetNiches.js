import { NICHE_KEYWORDS } from '../data/nicheKeywords.js';

// Turns the free-text categories in the admin's Google Sheet ("Online
// Advertising | Lead Generation | Social Media Marketing") into our niche
// slugs. Each category goes to the niche (or sub-niche) whose name or words
// it matches best; a site keeps up to three niches, and "General" when none
// match.

// Sheet words that our niche keyword list doesn't cover.
const SHEET_WORDS = {
  business: ['entrepreneur', 'enterprise', 'corporate', 'company', 'strategy', 'strategic', 'advisory', 'management', 'leadership', 'growth', 'productivity', 'team', 'agile', 'consulting', 'consultancy', 'b2b', 'business intelligence', 'market research', 'competitive advantage', 'market positioning', 'compliance', 'governance', 'regulatory', 'risk', 'customer experience', 'cx', 'client success', 'innovation', 'r d', 'product development', 'venture', 'venture capital', 'investor', 'startup ecosystem', 'franchise', 'outsourcing', 'membership', 'loyalty', 'subscription services', 'trust', 'fiduciary', 'project management', 'workforce', 'esg'],
  'startups-entrepreneurship': ['startup', 'startups', 'entrepreneur', 'entrepreneurs', 'entrepreneur hub', 'startup advice', 'entrepreneur support', 'small business'],
  'human-resources': ['hr', 'human resources', 'talent', 'talent acquisition', 'workforce', 'workplace', 'payroll', 'recruitment'],
  'services-consulting': ['consulting', 'advisory', 'business consulting', 'business services'],
  'digital-marketing': ['brand', 'branding', 'brand strategy', 'brand storytelling', 'lead generation', 'growth services', 'online growth', 'creative agency', 'public relations', 'pr', 'media relations', 'brand communication', 'copywriting', 'visual identity'],
  seo: ['search visibility', 'online presence', 'seo', 'search engine'],
  advertising: ['advertising', 'ads', 'online advertising'],
  'content-marketing': ['content production', 'content broadcasting', 'content creation', 'copywriting', 'content platform', 'brand storytelling'],
  'news-magazines': ['news', 'magazine', 'journalism', 'press', 'publishing', 'editorial', 'media', 'online magazine', 'news publishing', 'digital media', 'global topics', 'insights'],
  'technology-gadgets': ['virtual reality', 'vr', 'intelligent systems', 'clean technology', 'technology', 'tech', 'gadget', 'gadgets', 'digital transformation', 'it', 'innovation hub', 'smart'],
  saas: ['saas', 'cloud', 'cloud computing', 'software', 'automation'],
  'software-web-development': ['distributed systems', 'grid computing', 'open source', 'linux', 'system administration', 'performance tuning', 'web development', 'software', 'apps', 'app', 'developer', 'coding', 'it modernization', 'migration services', 'infrastructure', 'devops', 'web hosting', 'hosting'],
  'graphics-design': ['design', 'design studio', 'web design', 'ux', 'user experience', 'interface design', 'creative studio', 'visual'],
  'internet-telecom': ['telecommunications', 'telecom', 'network', 'networking', 'connectivity', 'internet', 'broadband'],
  'artificial-intelligence': ['ai', 'artificial intelligence', 'machine learning'],
  'computers-electronics': ['data analytics', 'data', 'analytics', 'scanning', 'monitoring', 'electronics'],
  cybersecurity: ['digital safety', 'alarm', 'alert systems', 'cybersecurity', 'cyber', 'vault', 'encryption'],
  'crypto-blockchain': ['cryptocurrency', 'digital assets', 'blockchain', 'crypto', 'distributed ledger', 'bitcoin', 'web3'],
  finance: ['passive income', 'yield', 'returns', 'payment processing', 'digital wallet', 'crowdfunding', 'grant', 'funding', 'asset protection', 'secure assets', 'finance', 'financial', 'wealth', 'wealth management', 'investing', 'investment', 'fintech', 'payments', 'capital', 'accounting', 'tax'],
  'loans-credit': ['lending', 'credit', 'loan', 'loans', 'lending credit'],
  'forex-trading': ['stock market', 'stock exchange', 'etf', 'index funds', 'currency exchange', 'trading', 'trading platform', 'financial markets', 'forex', 'stocks'],
  insurance: ['insurance'],
  'e-commerce': ['retail', 'commerce', 'merchant', 'sales commerce', 'multi vendor', 'consumer direct', 'direct commerce', 'e commerce', 'ecommerce', 'online shopping', 'online store', 'online boutique', 'marketplace'],
  'shopping-deals': ['gift', 'gift ideas', 'deal finder', 'rewards', 'loot', 'bundle', 'high end products', 'deals', 'discounts', 'coupons', 'shopping', 'premium products', 'luxury brand', 'luxury'],
  lifestyle: ['lifestyle', 'living', 'everyday', 'trends', 'tips', 'digital life', 'digital lifestyle', 'family living'],
  'home-garden': ['home', 'nest', 'home lifestyle', 'home solutions', 'interior'],
  'home-improvement': ['home improvement', 'renovation'],
  'home-services': ['relocation', 'cleaning', 'security guard', 'protection services', 'safety solutions', 'home services', 'local services', 'care services'],
  moving: ['moving', 'relocation services'],
  'construction-repairs': ['construction', 'construction services', 'builder', 'infrastructure services'],
  'real-estate': ['real estate', 'property', 'housing', 'property listings'],
  'logistics-transport': ['warehousing', 'distribution', 'procurement', 'fast delivery', 'delivery', 'logistics', 'shipping', 'freight', 'supply chain', 'moving logistics', 'transport'],
  'local-city-guides': ['local', 'city', 'urban', 'community', 'local guides', 'community news', 'community portal', 'neighborhood'],
  general: ['online resources', 'helpful guides', 'practical guides', 'knowledge platform', 'general'],
  health: ['addiction', 'recovery', 'healing', 'alternative medicine', 'natural products', 'organic products', 'biotechnology', 'health', 'healthcare', 'medical', 'wellness', 'vital', 'care', 'clinic'],
  medical: ['medical', 'medical practice', 'medical services', 'medical resources', 'healthcare platform'],
  'personal-development': ['mentorship', 'coaching', 'goal setting', 'self improvement', 'personal growth'],
  'industrial-manufacturing': ['heavy industry', 'equipment', 'tools', 'manufacturing', 'calibration', 'laboratory', 'testing'],
  gardening: ['gardening', 'organic growing', 'bloom', 'plants'],
  'mental-health': ['mental health', 'cognitive', 'brain', 'mindfulness'],
  fitness: ['fitness', 'fitness activities', 'gym', 'workout'],
  beauty: ['beauty', 'glow', 'radiance', 'skincare', 'cosmetics', 'self care'],
  skincare: ['skincare', 'skin'],
  fashion: ['wardrobe', 'couture', 'textiles', 'drapery', 'bridal', 'lace', 'fashion', 'apparel', 'style', 'boutique', 'clothing'],
  'education': ['academic', 'doctoral', 'study', 'school', 'education', 'learning', 'training', 'skill', 'skills', 'courses', 'tutorials', 'corporate learning', 'skill building', 'skill development', 'knowledge', 'webinar'],
  'jobs-careers': ['job board', 'job matching', 'job', 'jobs', 'careers', 'recruitment', 'talent acquisition', 'workplace'],
  'events-weddings': ['events', 'virtual events', 'conference', 'digital conference', 'wedding'],
  'books-literature': ['books', 'writing', 'literature', 'reading', 'word', 'language'],
  'environment-nature': ['carbon footprint', 'environmental', 'botanical', 'botanicals', 'conservation', 'sustainability', 'sustainable', 'green', 'eco', 'nature', 'grove', 'green business'],
  'renewable-energy-solar': ['solar', 'solar energy', 'renewable', 'power solutions'],
  energy: ['hydrogen', 'clean fuel', 'energy', 'power'],
  legal: ['patent', 'ip', 'agreement', 'legal', 'law', 'statute', 'attorney', 'lawyer'],
  automotive: ['automotive', 'car', 'cars', 'vehicle', 'motorsport', 'rally', 'racing'],
  sports: ['sports', 'sport', 'ball sports', 'racing events'],
  gaming: ['gaming', 'games', 'game', 'video games', 'gaming community'],
  entertainment: ['video production', 'broadcasting', 'entertainment', 'celebrities', 'celebrity', 'movies'],
  music: ['music', 'audio', 'artists', 'bands'],
  'arts-photography': ['art', 'arts', 'crafts', 'creative', 'visual arts'],
  photography: ['photography'],
  'crafts-diy': ['crafts', 'handmade', 'diy', 'creative hobbies'],
  'travel-tourism': ['holiday', 'destination', 'destination guides', 'sailing', 'marine', 'maritime', 'harbor', 'accommodation', 'hotel', 'travel', 'tourism', 'cruise', 'luxury travel'],
  'food-drink': ['coffee', 'coffeehouse', 'beverages', 'bakery', 'confections', 'pasta', 'cuisine', 'spices', 'gourmet', 'catering', 'menu', 'pub', 'tavern', 'brewing', 'treats', 'food', 'culinary', 'dining', 'restaurant', 'recipes', 'drink'],
  restaurants: ['restaurant', 'dining', 'restaurant dining'],
  'social-media': ['social media', 'influencer'],
  'social-media-marketing': ['social media marketing'],
  'kids-parenting': ['parenting', 'kids', 'family', 'baby'],
  'senior-care': ['senior', 'elderly', 'care services'],
  'casino-gambling': ['casino', 'casinos', 'gambling', 'igaming', 'slots', 'poker', 'online casino', 'jackpot', 'roulette'],
  'betting-fantasy-sports': ['betting', 'sports betting', 'bookmaker', 'bookmaker platform', 'betting tips', 'sportsbook', 'fantasy sports', 'prediction'],
  'cbd-cannabis': ['cbd', 'cannabis', 'marijuana', 'medical marijuana', 'hemp', 'dispensary', 'cbd store', 'cannabis dispensary'],
  vaping: ['vape', 'vaping', 'e cigarette', 'vape shop'],
  'animals-pets': ['animal', 'animal lovers', 'animal conservation', 'pets', 'pet', 'animals', 'dogs', 'cats'],
};

// Words too vague to pick a niche on their own.
const GENERIC = new Set(['services', 'solutions', 'platform', 'general', 'other', 'repairs', 'society']);

const norm = (text) => ` ${String(text).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;

// Every term for every niche slug we can use, longest first.
export const buildNicheMatcher = (taxonomy, blocked = []) => {
  const niches = [];
  taxonomy.niches.forEach((n) => {
    if (blocked.includes(n.slug)) return;
    niches.push({ slug: n.slug, name: n.name, parent: null });
    n.children.forEach((c) => { if (!blocked.includes(c.slug)) niches.push({ slug: c.slug, name: c.name, parent: n.slug }); });
  });
  const bySlug = new Map(niches.map((n) => [n.slug, n]));
  const terms = [];
  niches.forEach((n) => {
    const words = new Set([
      n.name,
      ...n.name.split(/&|,|\//).map((s) => s.trim()).filter((s) => s && !GENERIC.has(s.toLowerCase())),
      ...(NICHE_KEYWORDS[n.slug] || []),
      ...(SHEET_WORDS[n.slug] || []),
    ]);
    words.forEach((w) => {
      const t = norm(w);
      if (t.trim().length >= 2) terms.push({ slug: n.slug, term: t, exact: norm(n.name) === t, size: t.trim().split(' ').length });
    });
  });

  // The best niche for one category, or null.
  const matchOne = (category) => {
    const text = norm(category);
    if (!text.trim()) return null;
    const score = new Map();
    terms.forEach(({ slug, term, exact, size }) => {
      if (!text.includes(term)) return;
      // A whole-category match wins; longer phrases beat single words.
      const points = (exact && text === term ? 100 : 0) + (text === term ? 20 : 0) + size * 3 + 1;
      score.set(slug, (score.get(slug) || 0) + points);
    });
    let best = null;
    score.forEach((points, slug) => {
      // A sub-niche wins a tie with its parent: it says more.
      const tie = best && points === best.points && bySlug.get(slug).parent === best.slug;
      if (!best || points > best.points || tie) best = { slug, points };
    });
    return best?.slug || null;
  };

  // "A | B | C" -> { niches: [slugs, up to 3], unmatched: [categories] }
  const match = (cell) => {
    const parts = String(cell || '').split(/[|,;]/).map((s) => s.trim()).filter(Boolean);
    const out = [];
    const unmatched = [];
    parts.forEach((p) => {
      const slug = matchOne(p);
      if (!slug) unmatched.push(p);
      else if (!out.includes(slug)) out.push(slug);
    });
    const niches = out.slice(0, 3);
    if (!niches.length && bySlug.has('general')) niches.push('general');
    return { niches, categories: parts, unmatched };
  };

  return { match, matchOne, nameOf: (slug) => bySlug.get(slug)?.name || slug };
};
