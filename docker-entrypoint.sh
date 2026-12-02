#!/bin/sh
set -e

# Azure Key Vault (Secrets Store CSI mount) takes precedence; Vault below stays as legacy fallback.
SECRETS_FILE="${SECRETS_FILE:-/mnt/secrets/secrets.yaml}"
if [ -f "$SECRETS_FILE" ]; then
  echo "Loading secrets from $SECRETS_FILE..."
  eval "$(node -e '
    const s = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    for (const [k, v] of Object.entries(s))
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k))
        console.log(`export ${k}=\x27${String(v).replace(/\x27/g, "\x27\\\x27\x27")}\x27`);
  ' "$SECRETS_FILE")"
elif [ -n "$VAULT_ROLE_ID" ] && [ -n "$VAULT_SECRET_ID" ]; then
  echo "Fetching secrets from Vault..."
  node vault-fetch.js
  # Export Vault secrets into the process environment for Next.js server routes.
  if [ -f .env.local ]; then
    echo "Loading .env.local into environment..."
    # shellcheck disable=SC2046
    set -a
    # Prefer values from Vault; do not override already-set non-empty env unless from vault file.
    while IFS= read -r line || [ -n "$line" ]; do
      case "$line" in
        ''|\#*) continue ;;
      esac
      key=${line%%=*}
      raw=${line#*=}
      # Strip surrounding quotes written by vault-fetch.js
      val=$(printf '%s' "$raw" | sed -e 's/^"//' -e 's/"$//')
      export "$key=$val"
    done < .env.local
    set +a
  fi
fi

exec "$@"
