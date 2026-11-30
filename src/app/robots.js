const BASE = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Signed-in areas and the API have nothing for search engines.
      disallow: ['/api/', '/admin', '/orders', '/order/', '/service-orders', '/profile', '/my-listings', '/add-listing', '/edit-listing', '/marketplace', '/agency', '/agency-report/', '/client-report/', '/join-agency', '/referrals'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
