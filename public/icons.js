const paths = {
 book:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z M12 6v14',
 home:'m3 11 9-8 9 8 M5 10v10h5v-6h4v6h5V10',
 layers:'m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
 exam:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M8 12h8 M8 16h5',
 search:'M20 20l-5-5 M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0',
 history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',
 arrow:'M4 12h15 m-6-6 6 6-6 6', right:'m9 5 7 7-7 7', left:'m15 5-7 7 7 7',
 note:'M5 3h14v18H5z M8 3v18 M11 8h5 M11 12h5',
 chart:'M5 20V9 M12 20V4 M19 20v-7', list:'M8 6h12 M8 12h12 M8 18h12 M3 6h1 M3 12h1 M3 18h1',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2',
 flag:'M5 21V4q4-2 7 0t7 0v10q-4 2-7 0t-7 0', check:'m4 12 5 5L20 6'
}
export function icon(name) { return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>' }
