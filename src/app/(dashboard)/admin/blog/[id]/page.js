import { AdminPostEdit } from '@/views/AdminPosts';

// Module 12: write or edit one post ("new" for a new one).
export default async function Page({ params }) {
  const { id } = await params;
  return <AdminPostEdit kind="post" id={id} />;
}
