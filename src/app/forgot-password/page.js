import ForgotPassword from '@/views/ForgotPassword';

export const metadata = { title: 'Reset your password', robots: { index: false, follow: true } };

export default function Page() {
  return <ForgotPassword />;
}
