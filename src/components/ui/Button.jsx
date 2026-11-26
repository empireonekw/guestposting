import Link from 'next/link';
import { Loader2 } from 'lucide-react';

// "raised" (globals.css) gives the 3D look: a solid edge and a hard shadow
// that lifts on hover and presses in on click.
const VARIANTS = {
  primary: 'raised bg-brand-600 text-on-brand hover:bg-brand-500',
  dark: 'raised bg-ink text-on-dark',
  secondary: 'raised bg-surface text-ink hover:bg-canvas',
  ghost: 'text-ink-soft hover:bg-line-soft hover:text-ink',
  danger: 'raised bg-danger text-white',
};

const SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2',
};

export const buttonClass = ({ variant = 'primary', size = 'md', className = '' } = {}) =>
  `inline-flex items-center justify-center rounded-[var(--radius-control)] font-bold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 disabled:opacity-50 disabled:pointer-events-none ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

// One button for the whole site. Pass `href` to render a link that looks
// like a button.
const Button = ({ variant, size, className, href, loading = false, children, ...props }) => {
  const cls = buttonClass({ variant, size, className });
  if (href) {
    return (
      <Link href={href} className={cls} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" {...props} className={cls} disabled={loading || props.disabled}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
};

export default Button;
