// Gera os ícones PNG a partir do símbolo: node scripts/icons.mjs
import sharp from 'sharp';
const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#2b3bd1"/><g transform="translate(24 25) scale(${s}) translate(-24 -26)"><path d="M10 34.5a14 14 0 0 1 28 0" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><circle cx="24" cy="20.5" r="7.2" fill="#ffc42e" stroke="#2b3bd1" stroke-width="3.6"/></g></svg>`);
const out = (s, n, f) => sharp(svg(s), { density: 1200 }).resize(n, n).png().toFile(`public/${f}`);
const round = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11"/></svg>');
for (const n of [192, 512]) await sharp(await sharp(svg(1.12), { density: 1200 }).resize(n, n).png().toBuffer()).composite([{ input: await sharp(round, { density: 1200 }).resize(n, n).png().toBuffer(), blend: 'dest-in' }]).png().toFile(`public/icon-${n}.png`);
await out(0.86, 512, 'icon-maskable.png'); await out(1.05, 180, 'apple-touch-icon.png');
