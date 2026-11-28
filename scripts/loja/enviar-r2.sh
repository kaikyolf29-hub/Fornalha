#!/usr/bin/env bash
# Envia um instalador para o bucket R2 PRIVADO da loja: compilacoes/<commit>/<sistema>/<arquivo>,
# com o SHA-256 ao lado. Usa a API S3 do R2 (aws cli, que já vem nas máquinas do GitHub).
# Precisa de: R2_ACCOUNT_ID, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (token do R2), R2_BUCKET, GITHUB_SHA.
set -euo pipefail
sistema=$1
arquivo=$2
[ -f "$arquivo" ] || { echo "não achei $arquivo"; exit 1; }
endpoint="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
destino="s3://${R2_BUCKET}/compilacoes/${GITHUB_SHA}/${sistema}/$(basename "$arquivo")"
soma=$(sha256sum "$arquivo" | cut -d' ' -f1)
echo "$soma  $(basename "$arquivo")" > "$arquivo.sha256"
for i in 1 2 3; do
  aws s3 cp "$arquivo" "$destino" --endpoint-url "$endpoint" --only-show-errors && \
  aws s3 cp "$arquivo.sha256" "$destino.sha256" --endpoint-url "$endpoint" --only-show-errors && break
  echo "tentativa $i falhou; de novo em $((i * 10)) s"; sleep $((i * 10))
  [ "$i" = 3 ] && exit 1
done
echo "enviado: $destino (sha256 $soma)"
