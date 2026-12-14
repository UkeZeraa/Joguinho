// Salvamento com versão e migrações: ao mudar o formato do save numa atualização,
// aumente SAVE_VERSION e escreva a migração — ninguém perde o progresso.
const KEY = 'vagalume.save';
export const SAVE_VERSION = 1;

export const defaultSave = () => ({
  v: SAVE_VERSION,
  polen: 0,
  polenTotal: 0,
  meta: {},                         // id da melhoria da loja → nível comprado
  bought: {},                       // personagens comprados com pólen
  achievements: {},                 // id → data em que conseguiu
  stats: { runs: 0, kills: 0, wins: 0, bossKills: 0, evolutions: 0, bestTime: {}, bestLevel: 0, playTime: 0 },
  settings: { sfx: 0.7, music: 0.45, shake: true, dmgNumbers: true, quality: 'alta' },
  last: { char: 'lume', map: 'bosque' },
  seenVersion: '',
});

// MIGRATIONS[n] transforma um save da versão n-1 para a versão n
const MIGRATIONS = {
  // 2: s => { s.novoCampo = 0; return s; },
};

function merge(base, over) {
  for (const k in over) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') merge(base[k], v);
    else base[k] = v;
  }
  return base;
}

export function migrate(s) {
  if (!s || typeof s !== 'object') return defaultSave();
  s.v = s.v || 1;
  while (s.v < SAVE_VERSION) { const m = MIGRATIONS[s.v + 1]; if (m) s = m(s); s.v++; }
  return merge(defaultSave(), s);
}

export function load() {
  try { return migrate(JSON.parse(localStorage.getItem(KEY))); } catch { return defaultSave(); }
}
export function store(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* modo privado */ }
}

// Código para levar o progresso para outro aparelho
export function exportCode(s) { return btoa(unescape(encodeURIComponent(JSON.stringify(s)))); }
export function importCode(code) { return migrate(JSON.parse(decodeURIComponent(escape(atob(code.trim()))))); }
