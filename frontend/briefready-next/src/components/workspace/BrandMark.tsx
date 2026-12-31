export default function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="shrink-0 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
    >
      <rect width="64" height="64" rx="14" fill="#070b14" />
      <path
        d="M20 9h16l10 10v32a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M36 9v10h10" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinejoin="round" />
      <path
        d="M24 36l6 6 11-12"
        fill="none"
        stroke="#34d399"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}