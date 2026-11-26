import { Star } from 'lucide-react';

const Stars = ({ rating, size = 14 }) => (
  <span className="inline-flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={size} aria-hidden="true" className={n <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
    ))}
  </span>
);

export default Stars;
