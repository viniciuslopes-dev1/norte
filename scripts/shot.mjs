// Fotografa telas com dados de exemplo: node scripts/shot.mjs <rota> [--dark] [--only=m|d] [--click="texto ou seletor css"] [--full] [--out=nome]
// Precisa do servidor: npx vite --port 5173. Saída em .shots/<nome>-m.png e -d.png
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [route = 'hoje', ...o] = process.argv.slice(2); const opt = (k) => o.find((x) => x.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const flag = (k) => o.includes(`--${k}`); const name = opt('out') ?? route.replaceAll('/', '_') + (flag('dark') ? '-dark' : ''); mkdirSync('.shots', { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium/chrome-linux64/chrome' }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
for (const [k, w, h] of [['m', 390, 844], ['d', 1366, 850]]) {
  if (opt('only') && opt('only') !== k) continue;
  const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: flag('dark') ? 'dark' : 'light', hasTouch: k === 'm', reducedMotion: 'reduce' });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log(`[${k}] ERRO`, e.message)); p.on('console', (m) => m.type() === 'error' && console.log(`[${k}] console`, m.text().slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT ?? 5173}/?demo&shot#${route}`); await p.waitForTimeout(1100);
  for (const s of o.filter((x) => x.startsWith('--click=')).map((x) => x.slice(8))) { await (/^[.#\[]|>|^css=/.test(s) ? p.locator(s) : p.getByText(s, { exact: false }).or(p.getByLabel(s))).filter({ visible: true }).first().click({ timeout: 4000 }).catch((e) => console.log('clique falhou', s, e.message.split('\n')[0])); await p.waitForTimeout(450); }
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) console.log(`[${k}] a página vaza ${over}px na horizontal`);
  await p.screenshot({ path: `.shots/${name}-${k}.png`, fullPage: flag('full') }); console.log(`.shots/${name}-${k}.png`); await c.close();
}
await b.close();
