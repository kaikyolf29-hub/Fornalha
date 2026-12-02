// Atualiza crates/fornalha-core/manifest/chaves_canceladas.json com as chaves canceladas da loja (compras
// reembolsadas). Rode antes de cada versão; a loja recusa publicar uma compilação que não tenha todas.
//   node scripts/loja/canceladas.mjs
// A lista é pública e só tem o SHA-256 do código de cada compra (o código, que abre a chave, nunca sai da loja).
import { readFileSync, writeFileSync } from "node:fs";

const LOJA = "https://epnhhtqishyideuxgdix.supabase.co/functions/v1/loja";
const ARQUIVO = new URL("../../crates/fornalha-core/manifest/chaves_canceladas.json", import.meta.url);

const r = await fetch(`${LOJA}/canceladas`);
if (!r.ok) throw new Error(`a loja respondeu ${r.status}: ${await r.text()}`);
const { sha256 } = await r.json();
if (!Array.isArray(sha256) || sha256.some((h) => !/^[0-9a-f]{64}$/.test(h))) throw new Error("lista inválida da loja");
const atual = JSON.parse(readFileSync(ARQUIVO, "utf8"));
// nunca tira uma chave que já estava cancelada (um engano se desfaz à mão, de propósito)
const juntas = [...new Set([...(atual.sha256 || []), ...sha256])].sort();
const novas = juntas.length - (atual.sha256 || []).length;
writeFileSync(ARQUIVO, JSON.stringify({ ...atual, sha256: juntas }, null, 2) + "\n");
console.log(novas ? `${novas} chave(s) cancelada(s) nova(s); total ${juntas.length}. Faça o commit.` : `Nada novo; total ${juntas.length}.`);
