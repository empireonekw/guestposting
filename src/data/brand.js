// The site's name, tagline and logo files. Change them here and every page,
// email and chat label follows. Logo images live in public/brand/.
const BRAND = {
  name: 'Guest Posting',
  // The wordmark is drawn in two colours, like the logo: first + second.
  wordmark: ['GuestPosting', '.live'],
  tagline: 'Buy guest posts. Build authority.',
  promise: 'Quality articles · Strong backlinks · Real growth',
  supportName: 'Guest Posting support',
  // Shown on the contact page, footer, policies and contact section.
  supportEmail: 'guestpost.lives@gmail.com',
  logo: {
    // The icon is drawn in code (src/components/ui/LogoMark.jsx); these
    // files are copies for places that need an image.
    mark: '/brand/logo-mark.svg', // icon only (square)
    full: '/brand/logo-full.png', // icon with the name (for sharing, documents)
    favicon: '/brand/favicon.png', // browser tab icon (192 x 192); also src/app/favicon.ico
    apple: '/brand/apple-icon.png', // iPhone home screen icon (180 x 180)
    share: '/brand/og-image.png', // link preview image (1200 x 630)
  },
  // Logo colours (from the site palette): links/name, and the second link
  // plus ".live". On dark backgrounds: light green and brass.
  colors: { green: '#1f4d3a', brass: '#957a3e', greenLight: '#84ac93', brassLight: '#d6c08a' },
};

export default BRAND;
