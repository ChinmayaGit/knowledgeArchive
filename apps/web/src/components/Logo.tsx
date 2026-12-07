export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label="knowledgeArchive">
      <rect width="40" height="40" rx="11" fill="var(--accent)" />
      <ellipse cx="20" cy="20" rx="13" ry="5.5" fill="none" stroke="white" strokeOpacity=".55" strokeWidth="1.6" transform="rotate(-28 20 20)" />
      <circle cx="20" cy="20" r="5" fill="white" />
      <circle cx="30.5" cy="13.6" r="2.3" fill="white" />
      <circle cx="9.5" cy="26.4" r="1.6" fill="white" fillOpacity=".8" />
    </svg>
  );
}
