import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';

// Signed-in pages: kept out of search results.
export const metadata = { robots: { index: false, follow: false } };

export default function DashboardLayout({ children }) {
  return (
    <ProtectedRoute>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}
