/** Geladen halter waarvan de schijven oplopen: ijzer + een pad omhoog. Zelfde vorm als het app-icoon. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill="#18242f" />
      <rect x="10" y="46" width="80" height="8" rx="4" fill="#c3ced8" />
      <rect x="23" y="36" width="13" height="28" rx="4.5" fill="#f0b532" />
      <rect x="40" y="26" width="13" height="48" rx="4.5" fill="#4f93ea" />
      <rect x="57" y="15" width="14" height="70" rx="4.5" fill="#ee5240" />
      <rect x="75" y="38" width="7" height="24" rx="3" fill="#f1f5f8" />
    </svg>
  )
}
