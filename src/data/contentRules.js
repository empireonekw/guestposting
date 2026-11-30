// Module 10: content checks. The word lists the automatic article check
// uses (src/server/contentCheck.js). Checks only warn: they never reject an
// order on their own. Our team reviews flagged articles in Admin → Content.

// Restricted topics a site may accept for an extra price (listing.allowed and
// listing.topicPrices). Keys match ALL_RESTRICTED_TOPICS in listingOptions.
// A word counts once per article; "strong" words count double.
export const TOPIC_WORDS = {
  crypto: {
    words: ['cryptocurrency', 'cryptocurrencies', 'crypto', 'bitcoin', 'ethereum', 'blockchain', 'altcoin', 'altcoins', 'defi', 'nft', 'nfts', 'web3', 'stablecoin', 'memecoin', 'crypto exchange', 'crypto wallet', 'token sale', 'airdrop', 'staking', 'dogecoin', 'solana'],
    strong: ['bitcoin', 'cryptocurrency', 'ethereum', 'crypto exchange', 'altcoin'],
  },
  pharmacy: {
    words: ['pharmacy', 'online pharmacy', 'prescription', 'without prescription', 'pills', 'viagra', 'cialis', 'sildenafil', 'tadalafil', 'tramadol', 'xanax', 'oxycodone', 'adderall', 'modafinil', 'kratom', 'steroids', 'weight loss pills', 'diet pills', 'ozempic', 'semaglutide', 'medication online'],
    strong: ['online pharmacy', 'without prescription', 'viagra', 'cialis', 'tramadol', 'xanax', 'oxycodone', 'adderall'],
  },
  casino: {
    words: ['casino', 'casinos', 'gambling', 'slots', 'slot machine', 'poker', 'roulette', 'blackjack', 'jackpot', 'free spins', 'no deposit bonus', 'online casino', 'baccarat', 'lottery'],
    strong: ['online casino', 'free spins', 'no deposit bonus', 'slot machine'],
  },
  sports: {
    words: ['sports betting', 'sportsbook', 'betting odds', 'bookmaker', 'bookmakers', 'place a bet', 'betting tips', 'accumulator bet', 'parlay', 'betting site', 'esports betting'],
    strong: ['sportsbook', 'sports betting', 'betting site'],
  },
  cbd: {
    words: ['cbd', 'cannabidiol', 'cannabis', 'marijuana', 'thc', 'delta-8', 'delta 8', 'hemp oil', 'weed', 'edibles', 'dispensary', 'kratom'],
    strong: ['cbd oil', 'cannabidiol', 'delta-8', 'thc', 'dispensary'],
  },
};

// Never allowed on the marketplace, whatever the site accepts.
export const FORBIDDEN_WORDS = {
  adult: ['porn', 'porno', 'xxx', 'escort service', 'escorts', 'onlyfans leaks', 'sex cam', 'camgirls', 'nude pics'],
  fraud: ['fake passport', 'fake id', 'fake diploma', 'buy followers', 'carding', 'cvv shop', 'hacked accounts', 'essay mill', 'pay someone to take my exam'],
  weapons: ['buy guns online', 'ghost gun', 'untraceable gun', 'explosives for sale'],
  drugs: ['buy cocaine', 'buy mdma', 'buy heroin', 'buy meth', 'darknet market'],
};
export const FORBIDDEN_LABEL = {
  adult: 'adult content',
  fraud: 'fraud or fake documents',
  weapons: 'weapons sales',
  drugs: 'illegal drugs',
};

// Phrases that turn up far more in machine-written text than in articles
// people write. Only a hint: real writers use them too.
export const AI_PHRASES = [
  'delve into', 'delves into', 'delving into', 'in today\'s fast-paced', 'in today\'s digital', 'in the ever-evolving', 'ever-changing landscape',
  'it is important to note', 'it\'s important to note', 'it\'s worth noting', 'it is worth noting', 'in conclusion', 'in summary',
  'unlock the power', 'unlock the potential', 'unleash', 'game-changer', 'game changer', 'a testament to', 'rich tapestry', 'tapestry of',
  'navigate the complexities', 'navigating the', 'elevate your', 'seamlessly', 'harness the power', 'embark on', 'look no further',
  'whether you\'re a', 'plays a crucial role', 'plays a pivotal role', 'pivotal', 'paramount', 'myriad of', 'a plethora of', 'foster',
  'in the realm of', 'realm of', 'cutting-edge', 'robust', 'comprehensive guide', 'ultimate guide', 'treasure trove', 'bustling',
  'when it comes to', 'at the end of the day', 'all in all', 'without further ado', 'buckle up', 'dive into', 'let\'s dive',
];

// Common words left out of the keyword-stuffing count.
export const STOP_WORDS = new Set(('a about above after again against all also am an and any are as at be because been before being below between both but by '
  + 'can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into '
  + 'is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some '
  + 'such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where '
  + 'which while who whom why will with would you your yours yourself yourselves one two three get got make made many much may might must need new '
  + 'like use used using way well also even every first last best good great help know see time take want year years people thing things really').split(' '));

// Levels: info (good to know), warn (worth a look), high (our team reviews it).
export const LEVELS = ['info', 'warn', 'high'];
export const LEVEL_LABEL = { info: 'Note', warn: 'Warning', high: 'Needs review' };

// What happens to a flagged article in the admin queue.
export const REVIEW_STATUSES = ['open', 'cleared', 'asked', 'closed'];
export const REVIEW_LABEL = { open: 'Waiting for review', cleared: 'Looks fine', asked: 'Buyer asked to fix', closed: 'Order cancelled' };
