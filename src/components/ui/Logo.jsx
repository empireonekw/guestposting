import BRAND from '@/data/brand';
import LogoMark from './LogoMark';

// The site logo: the chain-link icon plus the two-colour name
// ("GuestPosting" + ".live"), in the site's forest green and brass.
// `tone="light"` is for dark backgrounds. `compact` shows the icon only
// (collapsed sidebar).
const ON_LIGHT = '[--logo-a:#1f4d3a] [--logo-b:#957a3e] [--logo-t:#1f4d3a] dark:[--logo-a:#84ac93] dark:[--logo-b:#d6c08a] dark:[--logo-t:#f7f5f0]';
const ON_DARK = '[--logo-a:#84ac93] [--logo-b:#d6c08a] [--logo-t:#f7f5f0]';

const Logo = ({ tone = 'dark', size = 'md', compact = false, label, className = '' }) => {
  const h = { sm: 28, md: 34, lg: 42 }[size];
  const text = { sm: 'text-[17px]', md: 'text-[20px]', lg: 'text-[25px]' }[size];
  const [first, second] = BRAND.wordmark;
  return (
    <span className={`inline-flex items-center gap-2 ${tone === 'light' ? ON_DARK : ON_LIGHT} ${className}`}>
      <LogoMark size={h} title={compact ? BRAND.name : undefined} />
      {!compact && (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className={`whitespace-nowrap font-sans font-extrabold tracking-tight ${text}`}>
            <span className="text-[var(--logo-t)]">{first}</span>
            <span className="text-[var(--logo-b)]">{second}</span>
          </span>
          {label && <span className="truncate border-l border-line pl-2 text-[12px] font-medium text-ink-faint">{label}</span>}
        </span>
      )}
    </span>
  );
};

export default Logo;
