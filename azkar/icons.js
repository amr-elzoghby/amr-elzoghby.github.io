const shapes={
 edit:'<path d="m16 4 4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15l-1 5Z"/><path d="M13 20h8"/>',
 undo:'<path d="M21 19v-3a7 7 0 0 0-7-7H4m5-5L4 9l5 5"/>',
 stats:'<path d="M3 3v18h18M8 16v-5m5 5V5m5 11V8" stroke-linecap="round" stroke-width="2"/>',
 half:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/>',
 tick:'<path d="m5 12 4 4 10-10" stroke-width="2.7"/>',
 empty:'<circle cx="12" cy="12" r="8.3"/>',
 dash:'<path d="M6 12h12"/>',
 reload:'<path d="M20 10a8 8 0 1 0-1.5 7M20 4v6h-6"/>',
 person:'<circle cx="12" cy="7.5" r="3.6"/><path d="M4.5 20c0-7.7 15-7.7 15 0"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2.7M12 20.3V23M1 12h2.7M20.3 12H23M4.2 4.2l2 2M17.8 17.8l2 2M19.8 4.2l-2 2M6.2 17.8l-2 2"/>',
 moon:'<path d="M20.8 14.6A9.3 9.3 0 0 1 9.2 3a9.4 9.4 0 1 0 11.6 11.6Z"/><path d="m16 2 1.1 3.2 3.2 1.1-3.2 1.1L16 10.5l-1.1-3.1-3.2-1.1 3.2-1.1Z" stroke-width="1.25"/><path d="M21 9.5v3m-1.5-1.5h3" stroke-width="1.2"/>',
 book:'<path d="M12 6c-3-2-6-2.7-10-1.7v14c4-.9 7-.3 10 1.7 3-2 6-2.6 10-1.7v-14c-4-1-7-.3-10 1.7Zm0 0v14"/>',
 calendar:'<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M7.5 2v5M16.5 2v5M3 10h18M8 14h.2M12 14h.2M16 14h.2M8 17.6h.2M12 17.6h.2"/>',
 friends:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1c0-6.8 14-6.8 14 0v1m-.8-15.4a3.5 3.5 0 0 1 0 6.8M18 14.5q4 .8 4 5.5"/>',
 add:'<circle cx="9" cy="7.5" r="3.6"/><path d="M2 20c0-7.5 14-7.5 14 0M19 8v6m-3-3h6"/>',
 close:'<path d="M6 6l12 12M6 18 18 6"/>',
 done:'<circle cx="12" cy="12" r="9.5"/><path d="m7.8 12.2 2.8 2.8 5.9-6"/>',
 house:'<path d="M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a1 1 0 0 0-1-1H5Q3 3 3 5v9q0 1 2 1"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="12" r="3"/><path d="m9 10 6-3.5M9 14l6 3.5"/>',
 resume:'<path d="M5 5c0-1 .5-2 2-2h10c1.5 0 2 1 2 2v16l-7-4-7 4Z"/>'
};
export function icon(key){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shapes[key]+'</svg>'}
const petal='<path d="M0 0C-10-9-1-11 0-15 1-11 10-9 0 0Z"/>';
const flower='<g fill="none" stroke="currentColor" stroke-width="1.35">'+Array.from({length:8},(_,i)=>'<g transform="rotate('+i*45+')">'+petal+'</g>').join('')+'<circle r="3" fill="currentColor"/></g>';
export function decorate(){
 document.querySelectorAll('[data-ico]').forEach(el=>el.innerHTML=icon(el.dataset.ico));
 document.querySelectorAll('.flourish').forEach(el=>el.innerHTML='<svg viewBox="0 0 126 34" aria-hidden="true"><path stroke="currentColor" stroke-width="1.4" d="M4 17H91"/><path fill="currentColor" d="M0 17 5 14 10 17 5 20ZM69 17 76 13 83 17 76 21Z"/><g transform="translate(106,17)">'+flower+'</g></svg>');
 document.querySelectorAll('.flower').forEach(el=>el.innerHTML='<svg viewBox="-16 -16 32 32" aria-hidden="true">'+flower+'</svg>');
}
