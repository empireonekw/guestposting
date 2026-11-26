'use client';

import { useRouter } from 'next/navigation';
import { ShoppingCart, Palmtree } from 'lucide-react';
import useSession from '@/lib/useSession';
import Button from '@/components/ui/Button';

// "Buy" for one listing (a guest post, or a link insertion): opens the one-form order page (signed-out visitors
// sign in first and come back). Off while the publisher is on vacation.
const BuyButton = ({ listing, size = 'sm', variant, className = '', label = 'Buy', product = 'guest_post' }) => {
  const router = useRouter();
  const { user } = useSession();
  if (listing.seller?.vacation) {
    return <Button size={size} variant="secondary" className={className} disabled><Palmtree size={14} /> Away</Button>;
  }
  const start = () => {
    const target = `/order/${listing._id}${product === 'link_insertion' ? '?product=link_insertion' : ''}`;
    router.push(user ? target : `/login?next=${encodeURIComponent(target)}`);
  };
  return <Button size={size} variant={variant} className={className} onClick={start}><ShoppingCart size={14} /> {label}</Button>;
};

export default BuyButton;
