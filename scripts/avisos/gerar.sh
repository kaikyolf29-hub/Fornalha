#!/usr/bin/env bash
# Gera a página de licenças de terceiros que vai DENTRO do instalador (app/ui) e no site.
# Precisa do cargo-about (cargo install cargo-about --locked --features cli). O CI roda antes de cada instalador.
set -euo pipefail
cd "$(dirname "$0")/../.."
saida=app/ui/licencas-de-terceiros.html
tmp=$(mktemp)
cargo about generate --manifest-path app/src-tauri/Cargo.toml -c scripts/avisos/about.toml scripts/avisos/about.hbs -o "$tmp"
PY=$(command -v python3 || command -v python)
"$PY" - "$tmp" "$saida" <<'PY'
import html, re, sys
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding="utf-8").read()
ignis = open("AVISOS.md", encoding="utf-8").read().split("```")[1].strip()
troca = {
    "@@THREE@@": open("app/ui/vendor/three/LICENSE", encoding="utf-8").read().strip(),
    "@@IGNIS@@": ignis,
    "@@KIMODO@@": open("crates/fornalha-core/kimodo/LICENSE", encoding="utf-8").read().strip(),
    "@@MPL2@@": open("crates/fornalha-core/kimodo/eigen/COPYING.MPL2", encoding="utf-8").read().strip(),
    "@@OFL_ARCHIVO@@": open("app/ui/fontes/OFL-Archivo.txt", encoding="utf-8").read().strip(),
    "@@OFL_CORMORANT@@": open("app/ui/fontes/OFL-CormorantGaramond.txt", encoding="utf-8").read().strip(),
}
for k, v in troca.items():
    s = s.replace(k, html.escape(v))
open(out, "w", encoding="utf-8").write(s)
PY
rm -f "$tmp"
mkdir -p site/publico
cp "$saida" site/publico/licencas.html
echo "gerado: $saida e site/publico/licencas.html ($(grep -c '<li>' "$saida") linhas)"
