import React from 'react';

/**
 * Original StepStamp geometric cadence mark:
 * Twin stride arcs paired with a kinetic rhythm pulse dot.
 */
export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M5 24.5C9.5 14.5 16.5 10 24.5 10"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M11 27.5C15 20.5 21 16.5 29.5 16.5"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      opacity="0.62"
    />
    <path
      d="M18.5 28.5C21.5 24.5 25.5 22.5 31 22.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.36"
    />
    <circle cx="27.5" cy="9.5" r="3" fill="currentColor" />
  </svg>
);

export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
    >
      {/* Light Alabaster & Coastal Morning Aura (Default) */}
      <div
        className="block dark:hidden absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, #FBFDFC 0%, #EEF6F5 46%, #F7F2EC 100%)',
        }}
      />

      {/* Dark Deep Coastal Slate Canvas */}
      <div
        className="hidden dark:block absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, #091D24 0%, #0E2A34 52%, #132833 100%)',
        }}
      />

      {/* Soft Upper-Right Coastal Breeze Glow */}
      <div
        className="absolute -top-24 right-[-6%] w-[420px] h-[420px] rounded-full blur-3xl opacity-65 dark:opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(112, 208, 198, 0.34) 0%, rgba(162, 224, 218, 0.14) 55%, transparent 76%)',
        }}
      />

      {/* Soft Lower-Left Morning Sand Warmth */}
      <div
        className="absolute -bottom-24 left-[-6%] w-[460px] h-[460px] rounded-full blur-3xl opacity-55 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(235, 194, 152, 0.34) 0%, rgba(226, 168, 158, 0.16) 52%, transparent 74%)',
        }}
      />

      {/* Original Architectural Cadence Contour Arcs (Light Mode) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="block dark:hidden absolute inset-0 w-full h-full opacity-70"
      >
        <defs>
          <linearGradient id="cadenceArcA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#14827B" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#C98A4B" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="cadenceArcB" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D4726A" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#14827B" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        <circle
          cx="1260"
          cy="140"
          r="260"
          fill="none"
          stroke="url(#cadenceArcA)"
          strokeWidth="1.2"
        />
        <circle
          cx="1260"
          cy="140"
          r="380"
          fill="none"
          stroke="url(#cadenceArcA)"
          strokeWidth="1"
          strokeDasharray="6 10"
        />
        <circle
          cx="1260"
          cy="140"
          r="510"
          fill="none"
          stroke="url(#cadenceArcA)"
          strokeWidth="0.9"
          opacity="0.7"
        />

        <circle
          cx="140"
          cy="820"
          r="280"
          fill="none"
          stroke="url(#cadenceArcB)"
          strokeWidth="1.2"
        />
        <circle
          cx="140"
          cy="820"
          r="430"
          fill="none"
          stroke="url(#cadenceArcB)"
          strokeWidth="1"
          strokeDasharray="4 12"
        />
      </svg>

      {/* Original Architectural Cadence Contour Arcs (Dark Mode) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="hidden dark:block absolute inset-0 w-full h-full opacity-55"
      >
        <circle
          cx="1260"
          cy="140"
          r="260"
          fill="none"
          stroke="#4EC2B8"
          strokeOpacity="0.16"
          strokeWidth="1.2"
        />
        <circle
          cx="1260"
          cy="140"
          r="390"
          fill="none"
          stroke="#4EC2B8"
          strokeOpacity="0.11"
          strokeWidth="1"
          strokeDasharray="6 10"
        />
        <circle
          cx="140"
          cy="820"
          r="300"
          fill="none"
          stroke="#E4B577"
          strokeOpacity="0.14"
          strokeWidth="1.2"
        />
        <circle
          cx="140"
          cy="820"
          r="440"
          fill="none"
          stroke="#E4B577"
          strokeOpacity="0.09"
          strokeWidth="1"
          strokeDasharray="4 12"
        />
      </svg>
    </div>
  );
};
