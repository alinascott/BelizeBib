import { entries, meta } from '../lib/data';
export function GET() {
  return new Response(JSON.stringify({ ...meta, history_moments: meta.moments, entries }), { headers: { 'Content-Type': 'application/json' } });
}
