// Builds the free traffic-band index (data/popularity) from Chrome's top-
// sites list and the Tranco top 1 million. About 20 MB of download.
// The refresh-popularity-index job also builds it automatically.
//
//   npm run build:popularity

const { buildPopularityIndex } = await import('../src/server/sitedata/popularity.js');
await buildPopularityIndex({ log: (m) => console.log(m) });
