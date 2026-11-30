import { AdminPostEdit } from '@/views/AdminPosts';

// Module 12: write or edit one page ("new" for a new one).
export default async function Page({ params }) {
  const { id } = await params;
  return <AdminPostEdit kind="page" id={id} />;
}
