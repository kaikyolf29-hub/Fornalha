// Confere o token OIDC do GitHub Actions (JWT RS256) sem dependências: só Web Crypto.
// Usado pelo Worker do site para aceitar instaladores grandes no R2 só deste repositório e só no
// "Run workflow" do criador.
import { deB64url } from "./loja.js";

export const EMISSOR = "https://token.actions.githubusercontent.com";
export const REPOSITORIO = "kaikyolf29-hub/Fornalha";
export const REPOSITORIO_ID = "1465016065";
export const AUDIENCIA = "fornalha-loja";

const dec = new TextDecoder();

/** jwks: função que devolve as chaves do GitHub ({keys:[...]}); nos testes vem uma de mentira. */
export async function conferirTokenDoGitHub(token, jwks, agoraSeg = Math.floor(Date.now() / 1000)) {
  const partes = String(token || "").split(".");
  if (partes.length !== 3) throw new Error("token malformado");
  const cab = JSON.parse(dec.decode(deB64url(partes[0])));
  const dados = JSON.parse(dec.decode(deB64url(partes[1])));
  if (cab.alg !== "RS256") throw new Error("algoritmo não aceito");
  const chaves = (await jwks()).keys || [];
  const jwk = chaves.find((k) => k.kid === cab.kid);
  if (!jwk) throw new Error("chave do GitHub desconhecida");
  const chave = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", chave, deB64url(partes[2]), new TextEncoder().encode(`${partes[0]}.${partes[1]}`));
  if (!ok) throw new Error("assinatura inválida");
  if (dados.iss !== EMISSOR) throw new Error("emissor errado");
  const aud = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
  if (!aud.includes(AUDIENCIA)) throw new Error("audiência errada");
  if (!(dados.exp > agoraSeg) || (dados.nbf && dados.nbf > agoraSeg + 60)) throw new Error("token vencido");
  if (dados.repository !== REPOSITORIO || String(dados.repository_id) !== REPOSITORIO_ID) throw new Error("repositório errado");
  if (dados.event_name !== "workflow_dispatch") throw new Error("só pelo Run workflow do criador");
  return dados;
}
