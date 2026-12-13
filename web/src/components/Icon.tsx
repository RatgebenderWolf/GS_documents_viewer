// Eigene SVG-Icons (keine externe Icon-Bibliothek/kein CDN).
const PATHS: Record<string, string> = {
  search: 'M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  star: 'M12 3.3l2.6 5.5 6 .7-4.4 4.1 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.5l6-.7L12 3.3zm0 4.6l-1.3 2.8-3.1.4 2.3 2.1-.6 3.1 2.7-1.5 2.7 1.5-.6-3.1 2.3-2.1-3.1-.4L12 7.9z',
  'star-filled': 'M12 3.3l2.6 5.5 6 .7-4.4 4.1 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.5l6-.7L12 3.3z',
  download: 'M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3zM4 18h16v2H4z',
  print: 'M7 3h10v4h2a3 3 0 0 1 3 3v7h-4v4H6v-4H2v-7a3 3 0 0 1 3-3h2V3zm2 2v2h6V5H9zm-1 10v4h8v-4H8zm-3-6a1 1 0 0 0-1 1v5h2v-2h12v2h2v-5a1 1 0 0 0-1-1H5z',
  link: 'M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0zM8.5 19.5a4 4 0 0 1-2.8-6.8l2.1-2.1 1.4 1.4-2.1 2.1a2 2 0 1 0 2.8 2.8l2.1-2.1 1.4 1.4-2.1 2.1a4 4 0 0 1-2.8 1.2zm8.6-6.1l-1.4-1.4 2.1-2.1a2 2 0 1 0-2.8-2.8l-2.1 2.1-1.4-1.4 2.1-2.1a4 4 0 0 1 5.7 5.7l-2.2 2z',
  filter: 'M3 5h18v2l-7 7v5l-4 2v-7L3 7V5z',
  close: 'M6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4 6.4 5z',
  video: 'M4 5h12a2 2 0 0 1 2 2v2.5l4-2.5v10l-4-2.5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v10h12V7H4z',
  doc: 'M6 2h8l6 6v14H6V2zm2 2v16h10V9h-5V4H8zm7 .8V7h2.2L15 4.8zM10 12h6v1.6h-6V12zm0 3.2h6v1.6h-6v-1.6z',
  external: 'M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  chevron: 'M6.4 8.6L12 14.2l5.6-5.6L19 10l-7 7-7-7 1.4-1.4z',
  back: 'M10 6l1.4 1.4L7.8 11H20v2H7.8l3.6 3.6L10 18l-6-6 6-6z',
  home: 'M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3l9-8z',
  news: 'M4 4h14v3h2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4zm2 2v12h10V6H6zm12 3v9h0V9zM8 8h6v3H8V8zm0 5h6v1.6H8V13zm0 3h6v1.6H8V16z',
  book: 'M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3zm2 2v12h10V5H7zm0 14h10v-0H7z',
  tool: 'M21.7 18.6l-8.6-8.6a5.5 5.5 0 0 0-7-7l3.3 3.3-2.3 2.3L3.8 5.3a5.5 5.5 0 0 0 7 7l8.6 8.6 2.3-2.3z',
  mail: 'M3 5h18v14H3V5zm2 2v.5l7 4.5 7-4.5V7H5zm14 2.8l-7 4.5-7-4.5V17h14V9.8z',
  phone: 'M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.2 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.2.2 2.4.6 3.6a1 1 0 0 1-.3 1l-2.2 2.2z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5z',
  minus: 'M5 11h14v2H5z',
  width: 'M3 5h2v14H3V5zm16 0h2v14h-2V5zM7 11h10v2H7v-2zm2.6-3.4L11 9l-3 3 3 3-1.4 1.4L5.2 12l4.4-4.4zm4.8 0L18.8 12l-4.4 4.4L13 15l3-3-3-3 1.4-1.4z',
  info: 'M11 7h2v2h-2V7zm0 4h2v6h-2v-6zm1-9a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.4l3.5 2.1-1 1.7-4.5-2.7V7z',
};

export function Icon({ name, label }: { name: string; label?: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      <path d={PATHS[name] ?? PATHS.link} fillRule="evenodd" />
    </svg>
  );
}
