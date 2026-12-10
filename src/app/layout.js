import { Inter, Fraunces } from 'next/font/google';
import 'flag-icons/css/flag-icons.min.css';
import './globals.css';
import BRAND from '@/data/brand';
import ThemeScript from '@/components/theme/ThemeScript';
import RefCapture from '@/components/marketing/RefCapture';
import JsonLd from '@/components/seo/JsonLd';
import { organizationLd, websiteLd } from '@/lib/seo';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
// Headings: an editorial serif.
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap', style: ['normal', 'italic'], axes: ['opsz'] });

const SITE_URL = process.env.FRONTEND_URL || 'https://guestposting.live';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${BRAND.name}: buy guest posts on real sites`,
    template: `%s | ${BRAND.name}`,
  },
  description: 'Find real publishers by niche, country, DR and traffic, and buy guest posts and link insertions.',
  applicationName: BRAND.name,
  // Full-size previews in Google (Discover, image results).
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  formatDetection: { telephone: false, email: false, address: false },
  // favicon.ico in this folder is picked up by Next on its own.
  icons: {
    icon: [{ url: BRAND.logo.favicon, type: 'image/png', sizes: '192x192' }],
    apple: [{ url: BRAND.logo.apple, sizes: '180x180' }],
  },
  // The preview shown when a link to the site is shared (WhatsApp, Facebook,
  // LinkedIn, X, Slack…).
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    url: '/',
    title: `${BRAND.name}: buy guest posts on real sites`,
    description: 'Find real publishers by niche, country, DR and traffic, and buy guest posts and link insertions.',
    images: [{ url: BRAND.logo.share, width: 1200, height: 630, alt: `${BRAND.name} logo` }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [BRAND.logo.share],
  },
};

export const viewport = { themeColor: '#1f4d3a' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="font-sans">
        <JsonLd data={[organizationLd(), websiteLd()]} />
        <RefCapture />
        {children}
      </body>
    </html>
  );
}
