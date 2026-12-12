import React from "react";

export function HeroDeveloperIllustration({ className = "w-full max-w-sm h-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hero-grad-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00C6FF" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="hero-grad-2" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="hero-grad-3" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.85" />
        </linearGradient>
        <filter id="glow-hero" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Ambient background glow */}
      <circle cx="200" cy="150" r="110" fill="url(#hero-grad-1)" opacity="0.15" filter="url(#glow-hero)" />

      {/* Floating Sparkles / Particles */}
      <circle cx="70" cy="60" r="4" fill="#38BDF8" opacity="0.9" className="hero-sparkle" />
      <circle cx="340" cy="80" r="6" fill="#2563EB" opacity="0.85" className="hero-sparkle" style={{ animationDelay: "0.9s" }} />
      <circle cx="320" cy="240" r="5" fill="#7C3AED" opacity="0.85" className="hero-sparkle" style={{ animationDelay: "1.8s" }} />
      <circle cx="50" cy="220" r="4" fill="#A855F7" opacity="0.8" className="hero-sparkle" style={{ animationDelay: "2.4s" }} />

      {/* Main IDE Window */}
      <g transform="translate(75, 45)">
        {/* Window Shadow & Frame */}
        <rect x="0" y="0" width="250" height="175" rx="16" fill="#FFFFFF" fillOpacity="0.92" stroke="#E2E8F0" strokeWidth="2" />
        {/* Window Titlebar */}
        <rect x="0" y="0" width="250" height="32" rx="16" fill="url(#hero-grad-1)" opacity="0.12" />
        <line x1="0" y1="32" x2="250" y2="32" stroke="#E2E8F0" strokeWidth="1" />
        {/* Window Control Buttons */}
        <circle cx="20" cy="16" r="5" fill="#EF4444" />
        <circle cx="36" cy="16" r="5" fill="#FBBF24" />
        <circle cx="52" cy="16" r="5" fill="#10B981" />
        {/* Code Lines Placeholder */}
        <rect x="20" y="50" width="80" height="8" rx="4" fill="url(#hero-grad-1)" />
        <rect x="110" y="50" width="50" height="8" rx="4" fill="#94A3B8" opacity="0.5" />
        <rect x="35" y="70" width="120" height="8" rx="4" fill="url(#hero-grad-2)" />
        <rect x="35" y="90" width="90" height="8" rx="4" fill="#64748B" opacity="0.4" />
        <rect x="50" y="110" width="70" height="8" rx="4" fill="url(#hero-grad-3)" />
        <rect x="20" y="130" width="160" height="8" rx="4" fill="#0284C7" opacity="0.6" />
        <rect x="20" y="150" width="100" height="8" rx="4" fill="#94A3B8" opacity="0.4" />
      </g>

      {/* Floating Tool Badge 1: JSON Braces */}
      <g transform="translate(45, 120)">
        <g className="hero-float-1">
          <rect x="0" y="0" width="56" height="56" rx="14" fill="#FFFFFF" stroke="url(#hero-grad-1)" strokeWidth="2" />
          <path d="M22 20C20 20 18 22 18 24V26C18 27.5 17 28 16 28C17 28 18 28.5 18 30V32C18 34 20 36 22 36" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M34 20C36 20 38 22 38 24V26C38 27.5 39 28 40 28C39 28 38 28.5 38 30V32C38 34 36 36 34 36" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>

      {/* Floating Tool Badge 2: Markdown & PDF */}
      <g transform="translate(290, 140)">
        <g className="hero-float-2">
          <rect x="0" y="0" width="60" height="60" rx="16" fill="#FFFFFF" stroke="url(#hero-grad-2)" strokeWidth="2" />
          <path d="M20 42V18L28 26L36 18V42" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 32L40 42M40 42L36 38M40 42L44 38" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      {/* Floating Gear / Shield Badge 3 */}
      <g transform="translate(260, 30)">
        <g className="hero-float-3">
          <rect x="0" y="0" width="48" height="48" rx="12" fill="#FFFFFF" stroke="url(#hero-grad-3)" strokeWidth="2" />
          <path d="M24 14L32 18V25C32 30 28 34 24 36C20 34 16 30 16 25V18L24 14Z" fill="url(#hero-grad-3)" opacity="0.3" stroke="#7C3AED" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
}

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
        <rect x="0" y="0" width="188" height="116" rx="18" fill="#FFFFFF" fillOpacity="0.94" stroke="#CBD5E1" strokeWidth="1.75" />
        <rect x="0" y="0" width="188" height="28" rx="18" fill="url(#nf-grad-soft)" />
        <line x1="0" y1="28" x2="188" y2="28" stroke="#E2E8F0" strokeWidth="1" />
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
          <rect x="0" y="0" width="46" height="46" rx="14" fill="#FFFFFF" stroke="url(#nf-grad-1)" strokeWidth="2" />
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
        <rect x="0" y="0" width="188" height="116" rx="18" fill="#FFFFFF" fillOpacity="0.94" stroke="#CBD5E1" strokeWidth="1.75" />
        <rect x="0" y="0" width="188" height="28" rx="18" fill="url(#err-grad-soft)" />
        <line x1="0" y1="28" x2="188" y2="28" stroke="#E2E8F0" strokeWidth="1" />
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
          <rect x="0" y="0" width="46" height="46" rx="14" fill="#FFFFFF" stroke="url(#err-grad-1)" strokeWidth="2" />
          <path d="M23 14V24" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
          <circle cx="23" cy="31" r="2" fill="#EF4444" />
        </g>
      </g>
    </svg>
  );
}
