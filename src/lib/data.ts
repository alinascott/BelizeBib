import raw from '../data/bibliography.json';

const fmtName = (c: any) => (c.role === 'author' || !c.role ? c.name : `${c.name} (${c.role})`);

export const meta = {
  title: raw.title as string, curator: raw.curator as string, version: raw.version_date as string,
  genres: raw.genres as string[], languages: raw.languages as string[],
  moments: raw.history_moments as { year: number; label: string }[], caption: (raw.header_caption || '') as string,
};

export const entries = (raw.entries as any[]).map((e) => ({
  id: e.id as string, title: e.title as string, subtitle: e.subtitle as string,
  authors: e.contributors.map(fmtName).join('; ') as string,
  year: e.year as number | null, year_display: e.year_display as string, year_certainty: e.year_certainty as string,
  edition: e.edition, publisher: e.publisher as string, place: e.place, langs: e.languages, genre: e.genre as string,
  kw: e.keywords, isbn: e.isbn, pages: e.pages, links: e.links, notes: e.notes,
  about: e.places_about, pc: e.publication_coords, journal: e.journal, issue: e.issue, month: e.month, held_at: e.held_at,
}));
export type Entry = (typeof entries)[number];

/* same publisher grouping the map uses */
export function canonPublisher(pub: string, genre?: string) {
  if (!pub) return genre === 'Journal article' ? 'Archival Record via BARS' : 'Publisher not recorded';
  if (/cubola/i.test(pub)) return 'Cubola Productions / Books';
  if (/image factory|imagination factri|factory books/i.test(pub)) return 'Image Factory Art Foundation';
  if (/self-published|independently published|bookbaby|lulu|xlibris|smashwords/i.test(pub)) return 'Self-published';
  if (/national institute of culture|\bNICH\b/.test(pub)) return 'National Institute of Culture and History (NICH)';
  if (/spear/i.test(pub)) return 'SPEAR';
  if (/ministry of education/i.test(pub)) return 'Ministry of Education';
  return pub.replace(/\s*\(.*?\)\s*/g, ' ').trim();
}
/* Library-style title sort key: ignore accents and case, leading punctuation/brackets ("[", "@", quotes)
   and a leading article in English or Spanish. Titles that start with a numeral ("@40: Conversations…")
   file under the digit, i.e. before "A" — we do not spell numbers out ("forty"). Keep in step with core.js. */
export const sortTitle = (t: string) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^[^a-z0-9]+/, '').replace(/^(a|an|the|el|la|los|las)\s+/, '');
export const byTitle = (a: { title: string }, b: { title: string }) => sortTitle(a.title).localeCompare(sortTitle(b.title));

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const publishers = (() => {
  const m = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.genre === 'Journal article' || !e.publisher) continue;
    const k = canonPublisher(e.publisher, e.genre);
    if (k === 'Self-published') continue;
    (m.get(k) || m.set(k, []).get(k)!).push(e);
  }
  return [...m.entries()].map(([name, list]) => ({ name, slug: slug(name), list })).sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
})();

/* tiny markdown for the About block */
const inline = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" rel="noopener">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
export function md(text: string) {
  const out: string[] = []; let list = false;
  for (const line of text.replace('[date]', meta.version).split('\n')) {
    if (line.startsWith('- ')) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(line.slice(2))}</li>`); continue; }
    if (list) { out.push('</ul>'); list = false; }
    if (line.startsWith('### ')) out.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (line.startsWith('## ')) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('\n');
}
/* the About text's first heading is the page's h1 */
export const aboutHtml = md(raw.reference as string).replace(/<h2>(.*?)<\/h2>/, '<h1>$1</h1>');

/* free-to-read links ("free / online" in the data) and where they live */
const freeSites: Record<string, string> = {
  '501academy.edu.bz': '501 Academy', 'drive.google.com': '501 Academy' /* all Drive copies come from its eBelize Library */, 'archive.org': 'Internet Archive',
  'scribd.com': 'Scribd', 'issuu.com': 'Issuu', 'ufdc.ufl.edu': 'UF Digital Collections', 'nichbelize.org': 'NICH',
  'ambergristoday.com': 'Ambergris Today', 'ambergriscaye.com': 'ambergriscaye.com',
};
export const freeSite = (url: string) => { const h = new URL(url).hostname.replace(/^www\./, ''); return freeSites[h] || h; };
export const freeLinks = (e: Entry) => ((e.links || []) as any[]).filter((l) => l.type === 'free / online');
export const free = entries.filter((e) => freeLinks(e).length).sort(byTitle);

/* 501 Academy's eBelize Library: works whose free copy came from it */
export const ebelize = {
  name: '501 Academy (eBelize Library)', slug: '501-academy', url: 'https://501academy.edu.bz/ebelize-library/',
  list: entries.filter((e) => ((raw.entries as any[]).find((r) => r.id === e.id)?.provenance || []).includes('ebelize')).sort(byTitle),
};
