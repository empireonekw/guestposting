import ReportView from '@/views/ReportView';

// Module 9: the report an agency shares with its client. No sign-in, no
// prices, and none of our branding: it is the agency's document.
export const metadata = { title: { absolute: 'Link report' }, robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function Page({ params }) {
  const { token } = await params;
  return <ReportView token={token} />;
}
