// Conexão com o site do Conselho (ranking, Cérebros, cosméticos e relíquias).
// O jogo funciona sem isso: se a API não existir (GitHub Pages, arquivo local, sem internet)
// tudo continua igual e só o ranking global e a loja de Cérebros ficam indisponíveis.
const API = '/api/zumbi';

export const online = {
  disponivel: false,     // a API respondeu
  logado: false,
  username: null,
  nome: null,
  cerebros: 0,
  cosmeticos: [],        // ids comprados ou ganhos (guardados no servidor)
  comprarUrl: '/membros/jogos/zumbi/cerebros',
  entrarUrl: '/entrar?next=/zumbi/index.html',
};

async function chamar(caminho, opcoes = {}) {
  if (location.protocol === 'file:') return null;
  try {
    const r = await fetch(API + caminho, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: opcoes.body ? { 'Content-Type': 'application/json' } : undefined,
      ...opcoes,
      body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
    });
    const tipo = r.headers.get('content-type') || '';
    if (!tipo.includes('application/json')) return null;   // página 404 do GitHub Pages etc.
    const j = await r.json();
    return { status: r.status, ...j };
  } catch (e) {
    return null;
  }
}

/** Descobre se o jogo está dentro do site e quem está logado. */
export async function conectar() {
  const r = await chamar('/eu');
  if (!r) return online;
  online.disponivel = true;
  online.logado = !!r.logado;
  online.username = r.username || null;
  online.nome = r.nome || null;
  online.cerebros = r.cerebros || 0;
  online.cosmeticos = Array.isArray(r.cosmeticos) ? r.cosmeticos : [];
  if (r.comprarUrl) online.comprarUrl = r.comprarUrl;
  if (r.entrarUrl) online.entrarUrl = r.entrarUrl;
  return online;
}

/** Manda o resumo do perfil (nível, arsenal, visual) para aparecer no ranking. */
export async function enviarPerfil(resumo) {
  if (!online.logado) return null;
  return chamar('/perfil', { method: 'POST', body: resumo });
}

/** Avisa que uma raid começou e recebe um bilhete; o servidor confere o tempo no fim. */
export async function comecarRaid(dados) {
  if (!online.logado) return null;
  const r = await chamar('/raid/inicio', { method: 'POST', body: dados });
  return r && r.token ? r.token : null;
}

/** Fim da raid: o servidor valida, atualiza o ranking e sorteia as relíquias dos chefes. */
export async function terminarRaid(token, resumo) {
  if (!online.logado || !token) return null;
  const r = await chamar('/raid/fim', { method: 'POST', body: { token, ...resumo } });
  if (r && Array.isArray(r.cosmeticos)) online.cosmeticos = r.cosmeticos;
  if (r && typeof r.cerebros === 'number') online.cerebros = r.cerebros;
  return r;
}

export async function ranking() {
  return chamar('/ranking');
}

/** Compra um cosmético com Cérebros. O preço e o saldo são conferidos no servidor. */
export async function comprarCosmetico(id) {
  const r = await chamar('/loja', { method: 'POST', body: { id } });
  if (r && r.ok) {
    online.cerebros = r.cerebros;
    online.cosmeticos = r.cosmeticos;
  }
  return r;
}

/** Texto seguro para colocar dentro de innerHTML (nomes vêm de outros jogadores). */
export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
