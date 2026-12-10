const BASE = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Signed-in areas and the API have nothing for search engines.
      disallow: ['/api/', '/admin', '/dashboard', '/orders', '/order/', '/service-orders', '/profile', '/my-listings', '/add-listing', '/edit-listing', '/marketplace', '/agency', '/agency-report/', '/client-report/', '/join-agency', '/referrals', '/cart', '/saved', '/saved-searches', '/messages', '/reviews', '/sheets', '/start-selling', '/compare', '/forgot-password'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
