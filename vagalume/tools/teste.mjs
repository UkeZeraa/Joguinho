// Teste automático: abre o jogo num navegador sem tela, joga uma partida acelerada
// e falha se aparecer algum erro no console.   Uso:  node vagalume/tools/teste.mjs [pasta-para-prints]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(p));
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;

const errors = [];
const browser = await chromium.launch();
async function play(viewport, label) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', e => errors.push(`[${label}] ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${label}] ${m.text()}`); });
  await page.goto(url);
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: `${shots}/${label}-menu.png` });
  // libera tudo para testar todo o conteúdo
  await page.evaluate(() => { const s = window.vagalume.save; s.polen = 99999; for (const a of ['cinco_min', 'amanhecer', 'cacador']) s.achievements[a] = 1; });
  for (const scr of ['chars', 'shop', 'achievements', 'bestiary', 'options', 'news']) {
    await page.evaluate(s => window.vagalume.ui[s](), scr);
    await page.waitForTimeout(80);
    if (shots && ['chars', 'shop', 'bestiary'].includes(scr)) await page.screenshot({ path: `${shots}/${label}-${scr}.png` });
  }
  for (const [char, map] of [['lume', 'bosque'], ['brasa', 'pantano'], ['aurora', 'bosque']]) {
    await page.evaluate(([c, m]) => window.vagalume.start(c, m), [char, map]);
    const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
    for (let step = 0; step < 40; step++) {
      await page.keyboard.down(keys[step % 4]);
      await page.waitForTimeout(150);
      await page.keyboard.up(keys[step % 4]);
      // escolhe melhorias e fecha baús sozinho
      await page.evaluate(() => {
        const ui = window.vagalume.ui, r = window.vagalume.run;
        if (!r || r.over) return;
        if (ui.choices) ui.pick(0);
        else if (r.state === 'menu') ui.actions.chestOk();
        r.player.hp = r.stats.maxHp; // imortal no teste
      });
      if (step === 10) await page.evaluate(() => { const r = window.vagalume.run; r.time = 295; r.gainXp(800); });
      if (step === 18) await page.evaluate(() => { const r = window.vagalume.run; r.time = 535; r.pickups.push({ type: 'chest', x: r.player.x, y: r.player.y }); });
      if (step === 22 && shots) await page.screenshot({ path: `${shots}/${label}-${char}-jogo.png` });
    }
    const info = await page.evaluate(() => { const r = window.vagalume.run; return { t: Math.round(r.time), lvl: r.level, kills: r.kills, inim: r.enemies.length, armas: r.weapons.map(w => w.id + w.level).join(',') }; });
    console.log(label, char, map, JSON.stringify(info));
    await page.evaluate(() => window.vagalume.run.finish(false));
    await page.waitForTimeout(200);
    if (shots) await page.screenshot({ path: `${shots}/${label}-${char}-fim.png` });
  }
  // vitória
  await page.evaluate(() => { window.vagalume.start('lume', 'bosque'); window.vagalume.run.time = 599; });
  await page.waitForTimeout(4500);
  const won = await page.evaluate(() => window.vagalume.run.won);
  if (!won) errors.push(`[${label}] amanhecer não deu vitória`);
  await page.close();
}
await play({ width: 1280, height: 720 }, 'pc');
await play({ width: 390, height: 844 }, 'celular');
await browser.close();
server.close();
if (errors.length) { console.error('ERROS:\n' + [...new Set(errors)].join('\n')); process.exit(1); }
console.log('OK: nenhum erro');
