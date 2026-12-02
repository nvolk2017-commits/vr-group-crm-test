const paths={
 tasks:'<path d="m3 7 2 2 4-5m3 3h9M3 16l2 2 4-5m3 3h9"/>',
 bell:'<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zM10 19a2 2 0 0 0 4 0"/>',
 overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 projects:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
 finance:'<path d="M19 7V5a2 2 0 0 0-2-2L5 6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5"/><path d="M21 12h-5v4h5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>', diagonal:'<path d="M6 17 18 5M7 5h11v11"/>',
 down:'<path d="M6 7l12 10m0-9v9H9"/>',up:'<path d="m5 17 13-11m-9 0h9v9"/>',
 balance:'<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>',
 layers:'<path d="m3 8 9-5 9 5-9 5zM4 13l8 5 8-5M4 17l8 5 8-5"/>',
 user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
 login:'<path d="M14 4h5v16h-5m-11-8h12m-5-5 5 5-5 5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v7l4 2"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 pin:'<path d="m8 3 10 5-3 2-2 5-3-1-4 6 2-8-3-2 4-4z"/>',
 bag:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13c6 3 12 3 18 0"/>',
 grid:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
 flag:'<path d="M5 21V4m0 1c5-4 9 4 14 0v9c-5 4-9-4-14 0"/>',
 logout:'<path d="M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5"/>',trash:'<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14m-8 4v6m4-6v6"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',check:'<path d="m4 12 5 5L20 6"/>'
};
export const icon=(name,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>';
