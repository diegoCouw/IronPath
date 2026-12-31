const P: Record<string, string> = {
  home: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
  body: 'M12 7.6a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM5 10.5h14M9 10.5V22M15 10.5V22M9 15.5h6',
  dumbbell: 'M3 9.5v5M6.5 6.5v11M17.5 6.5v11M21 9.5v5M6.5 12h11',
  history: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4.5l3 2',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  back: 'M15 5l-7 7 7 7', chev: 'M9 5l7 7-7 7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14', minus: 'M6 12h12', check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6L6 18',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.5M12 7.6v.1',
  warn: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.2v.1',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  edit: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19z', swap: 'M4 8h14l-3.5-3.5M20 16H6l3.5 3.5',
  play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 6v12M15.5 6v12',
  save: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15', upload: 'M12 15.5v-11M7.5 9 12 4.5 16.5 9M4.5 19.5h15',
  bike: 'M6 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM18 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM6 15l3.5-6.5h6L18 15M9.5 8.5l3 6.5M14.5 5.5h2l-1 3M8 6.5h3',
  run: 'M14.5 5.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM7 9.5l3.5-2 3 1.5-2.5 5 3.5 2.5-1 5M11 14l-2 3.5H5M13.5 9l2 2.5H19',
  row: 'M3 18.5h18M6 15.5h7M9.5 15.5 8 9l6 2.5 6-3M8 9a1.9 1.9 0 1 0 0-3.8A1.9 1.9 0 0 0 8 9ZM13 15.5l4-3',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20', star: 'M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z', filter: 'M4 6h16M7 12h10M10 18h4', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.1M4.5 12h.1M4.5 18h.1',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3', camera: 'M4 7.5h3.5L9.5 5h5l2 2.5H20v12H4zM12 16.5a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z',
  update: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v4h-4', phone: 'M8 2.8h8a1.5 1.5 0 0 1 1.5 1.5v15.4a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5V4.3A1.5 1.5 0 0 1 8 2.8ZM10.8 18.4h2.4',
  share: 'M12 14V3.5M8 7l4-3.5L16 7M7 10.5H5.5v10h13v-10H17', skip: 'M6 6l8 6-8 6zM17.5 6v12', flag: 'M6 21V4M6 5h11l-2 4 2 4H6', chart: 'M4 19.5h16M5 15l4.5-5 3.5 3 6-7.5',
}
export type IconName = keyof typeof P
export function Icon({ n, size = 24, className, fill }: { n: string; size?: number; className?: string; fill?: boolean }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
}
