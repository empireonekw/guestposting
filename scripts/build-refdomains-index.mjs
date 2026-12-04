// Builds the free referring-domains index (data/refdomains) from Common
// Crawl's web graph. Streams ~11 GB; takes 30–60 minutes and ~400 MB of
// memory. Re-run when Common Crawl publishes a new graph (every ~3 months),
// after npm run build:authority for the same release.
//
//   npm run build:refdomains
//   npm run build:refdomains -- --max-mb 200      (quick partial test)

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : undefined; };
const { buildRefDomainsIndex } = await import('../src/server/sitedata/refdomains.js');
await buildRefDomainsIndex({ maxMb: Number(arg('max-mb')) || 0, log: (m) => console.log(m) });
