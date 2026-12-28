// Saves the player count of every game on Roblox's charts, once per run.
// One file per day: data/YYYY-MM-DD.json = { times: ["HH:MM"], names: {id: name}, players: {id: [n|null, ...]} } (UTC)
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';

const KEEP_DAYS = 60;
const get = async url => {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} from ${url}`);
    await new Promise(s => setTimeout(s, (process.env.FAST ? 1 : 5000) * (i + 1)));
  }
  throw new Error(`Gave up on ${url}`);
};

const now = new Map();
let token = '';
for (let page = 0; page < 12; page++) {
  const j = await get('https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=recorder&device=computer&country=all'
    + (token ? '&sortsPageToken=' + encodeURIComponent(token) : ''));
  for (const s of j.sorts ?? []) for (const g of s.games ?? [])
    if (g.universeId) now.set(String(g.universeId), { name: g.name, n: g.playerCount });
  token = j.nextSortsPageToken;
  if (!token) break;
}
if (now.size < 200) throw new Error(`Only ${now.size} games came back, not saving a broken reading`);

// Games to always record, even when they are off the charts.
const extra = JSON.parse(await readFile('always.json', 'utf8')).map(String).filter(id => !now.has(id));
for (let i = 0; i < extra.length; i += 50) {
  const j = await get('https://games.roblox.com/v1/games?universeIds=' + extra.slice(i, i + 50).join(','));
  for (const g of j.data ?? []) now.set(String(g.id), { name: g.name, n: g.playing });
}

const iso = new Date().toISOString(), day = iso.slice(0, 10), file = `data/${day}.json`;
await mkdir('data', { recursive: true });
let d = { times: [], names: {}, players: {} };
try { d = JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const col = d.times.length;
d.times.push(iso.slice(11, 16));
for (const [id, g] of now) {
  d.names[id] = g.name;
  (d.players[id] ??= Array(col).fill(null)).push(g.n);
}
for (const row of Object.values(d.players)) while (row.length < d.times.length) row.push(null);
await writeFile(file, JSON.stringify(d));

const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
for (const f of await readdir('data')) if (f < cutoff) await unlink('data/' + f);
console.log(`Saved ${now.size} games at ${day} ${d.times.at(-1)} UTC`);
