export function EmptyStateIllustration({ className = "w-48 h-48 mx-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} hero-float-1`}
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="70" fill="#2563EB" fillOpacity="0.08" />
      <path
        d="M65 100C65 80.67 80.67 65 100 65C119.33 65 135 80.67 135 100"
        stroke="#94A3B8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="85" cy="90" r="6" fill="#64748B" />
      <circle cx="115" cy="90" r="6" fill="#64748B" />
      <path
        d="M85 125C92 120 108 120 115 125"
        stroke="#7C3AED"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotFoundIllustration({ className = "w-full max-w-[260px] h-auto mx-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nf-grad-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="nf-grad-soft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.14" />
        </linearGradient>
      </defs>

      <circle cx="140" cy="92" r="72" fill="url(#nf-grad-soft)" />
      <circle cx="48" cy="48" r="4" fill="#38BDF8" className="hero-sparkle" />
      <circle cx="236" cy="54" r="5" fill="#7C3AED" className="hero-sparkle" style={{ animationDelay: "1.1s" }} />
      <circle cx="226" cy="138" r="3.5" fill="#2563EB" className="hero-sparkle" style={{ animationDelay: "1.9s" }} />

      {/* Browser / pocket window */}
      <g transform="translate(46, 32)">
        <rect x="0" y="0" width="188" height="116" rx="18" fillOpacity="0.96" strokeWidth="1.75" className="fill-card stroke-border" />
        <rect x="0" y="0" width="188" height="28" rx="18" fill="url(#nf-grad-soft)" />
        <line x1="0" y1="28" x2="188" y2="28" strokeWidth="1" className="stroke-border" />
        <circle cx="16" cy="14" r="4" fill="#EF4444" opacity="0.85" />
        <circle cx="29" cy="14" r="4" fill="#FBBF24" opacity="0.85" />
        <circle cx="42" cy="14" r="4" fill="#10B981" opacity="0.85" />

        {/* 404 digits */}
        <path
          d="M52 54V76M52 76H68M64 64V88"
          stroke="url(#nf-grad-1)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="81"
          y="54"
          width="26"
          height="34"
          rx="13"
          stroke="url(#nf-grad-1)"
          strokeWidth="5"
        />
        <path
          d="M121 54V76M121 76H137M133 64V88"
          stroke="url(#nf-grad-1)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating search badge */}
      <g transform="translate(194, 96)">
        <g className="hero-float-1">
          <rect x="0" y="0" width="46" height="46" rx="14" stroke="url(#nf-grad-1)" strokeWidth="2" className="fill-card" />
          <circle cx="21" cy="21" r="8" stroke="#2563EB" strokeWidth="2.5" />
          <path d="M27 27L33 33" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

export function ErrorStateIllustration({ className = "w-full max-w-[260px] h-auto mx-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="err-grad-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="55%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="err-grad-soft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FB923C" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0.14" />
        </linearGradient>
      </defs>

      <circle cx="140" cy="92" r="72" fill="url(#err-grad-soft)" />
      <circle cx="50" cy="52" r="4" fill="#FB923C" className="hero-sparkle" />
      <circle cx="234" cy="48" r="5" fill="#EF4444" className="hero-sparkle" style={{ animationDelay: "1.0s" }} />
      <circle cx="228" cy="142" r="3.5" fill="#7C3AED" className="hero-sparkle" style={{ animationDelay: "1.8s" }} />

      {/* Browser / tool card */}
      <g transform="translate(46, 32)">
        <rect x="0" y="0" width="188" height="116" rx="18" fillOpacity="0.96" strokeWidth="1.75" className="fill-card stroke-border" />
        <rect x="0" y="0" width="188" height="28" rx="18" fill="url(#err-grad-soft)" />
        <line x1="0" y1="28" x2="188" y2="28" strokeWidth="1" className="stroke-border" />
        <circle cx="16" cy="14" r="4" fill="#EF4444" opacity="0.9" />
        <circle cx="29" cy="14" r="4" fill="#FBBF24" opacity="0.85" />
        <circle cx="42" cy="14" r="4" fill="#10B981" opacity="0.5" />

        {/* Status lines */}
        <rect x="24" y="48" width="92" height="8" rx="4" fill="url(#err-grad-1)" opacity="0.85" />
        <rect x="24" y="66" width="140" height="8" rx="4" fill="#94A3B8" opacity="0.35" />
        <rect x="24" y="84" width="108" height="8" rx="4" fill="#94A3B8" opacity="0.25" />
      </g>

      {/* Floating alert badge */}
      <g transform="translate(194, 94)">
        <g className="hero-float-1">
          <rect x="0" y="0" width="46" height="46" rx="14" stroke="url(#err-grad-1)" strokeWidth="2" className="fill-card" />
          <path d="M23 14V24" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
          <circle cx="23" cy="31" r="2" fill="#EF4444" />
        </g>
      </g>
    </svg>
  );
}
