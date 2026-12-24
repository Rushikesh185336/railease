export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F4C81" />
      {/* Abstract twin rails converging toward a forward signal chevron */}
      <path
        d="M11 29L17.5 11"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M29 29L22.5 11"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M13 24H27"
        stroke="#93C5FD"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M15.5 18H24.5"
        stroke="#FBBF24"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

