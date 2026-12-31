const controlPaths={
  mic: '<rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6"/>',
  board: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M2 14h20M9 5v14m7-14v14"/><circle cx="9" cy="10" r="2" fill="currentColor"/>',
  repeat: '<path d="M16 2l3 3-3 3M19 5H8a5 5 0 0 0-5 5v2m5 10-3-3 3-3m-3 3h11a5 5 0 0 0 5-5v-2"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3.6"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
  triangle: '<path d="M6 4.5 Q6 3 7.5 4L20 11.2Q21 12 20 12.8L7.5 20Q6 21 6 19.5Z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15.5 5 8.5 12l7 7"/>',
  arrowRight: '<path d="m8.5 5 7 7-7 7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  refresh: '<path d="M4 4v6h6M4 10a8 8 0 1 1 2 8"/>',
  speaker: '<path d="M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6m3-9q5 6 0 12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  settings: '<path d="M10 2h4l.5 2.3 2.2 1.3 2.3-.7 2 3.5-1.7 1.7v3.8l1.7 1.7-2 3.5-2.3-.7-2.2 1.3L14 22h-4l-.5-2.3-2.2-1.3-2.3.7-2-3.5 1.7-1.7v-3.8L3 8.4l2-3.5 2.3.7 2.2-1.3Z"/><circle cx="12" cy="12" r="3.2"/>',
};
export function controlGlyph(name){
  return '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+controlPaths[name]+'</g>';
}
export function controlIcon(name){
  return '<svg aria-hidden="true" viewBox="0 0 24 24">'+controlGlyph(name)+'</svg>';
}
