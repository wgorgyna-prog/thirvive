export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#65DDE6" />
          <stop offset="1" stopColor="#2F7BFF" />
        </linearGradient>
      </defs>
      <path d="M16 2 28 9v14l-12 7L4 23V9z" fill="none" stroke="url(#lg1)" strokeWidth="2" />
      <path d="M16 8v16M10 12l6-4 6 4" stroke="url(#lg1)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="18" r="2.4" fill="#65DDE6" />
    </svg>
  )
}
