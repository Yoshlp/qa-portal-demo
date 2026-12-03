// QA Portal mark: a "Q" whose tail is a review check.
export default function Logo({ size = 30, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true} aria-label={title} style={{ flexShrink: 0, display: 'block' }}>
      <rect width="32" height="32" rx="8" fill="#23705F" />
      <circle cx="15.2" cy="15.2" r="8.3" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M14.6 20.3l3.6 3.6 7-7.6" fill="none" stroke="#23705F" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.6 20.3l3.6 3.6 7-7.6" fill="none" stroke="#E2BC72" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
