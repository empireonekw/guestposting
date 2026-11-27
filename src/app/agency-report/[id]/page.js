import ProtectedRoute from '@/components/ProtectedRoute';
import ReportView from '@/views/ReportView';

// Module 9: the agency's own white-label report for a project (print or
// save as PDF). No dashboard around it, so it prints clean.
export const metadata = { title: { absolute: 'Link report' }, robots: { index: false, follow: false } };

export default async function Page({ params }) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <ReportView projectId={id} />
    </ProtectedRoute>
  );
}
