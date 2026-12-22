#!/usr/bin/env bash
# Instala la parte SERVIDOR del plugin server-icon en este servidor OpenCode.
# Uso:  bash install.sh 🟩
# El emoji se escribe en ~/.config/opencode/.env como MACHINE_PREFIX.
set -euo pipefail

EMOJI="${1:-}"
if [ -z "$EMOJI" ]; then
  echo "ERROR: falta el emoji. Uso: bash install.sh 🟩" >&2
  exit 1
fi

CFG="$HOME/.config/opencode"
DEST="$CFG/plugins/server-icon"
mkdir -p "$DEST/src"

cp package.json "$DEST/package.json"
cp src/index.ts "$DEST/src/index.ts"
cp src/rpc.ts "$DEST/src/rpc.ts"

# Registrar el plugin en opencode.json (global del servidor), conservando lo demas.
REG="$CFG/opencode.json"
[ -f "$REG" ] || echo '{"$schema":"https://opencode.ai/config.json"}' > "$REG"
cp "$REG" "$REG.bak-servericon-$(date +%Y%m%d-%H%M%S)"

python3 - "$REG" <<'PY'
import json, sys
p = sys.argv[1]
with open(p, encoding="utf-8") as f:
    data = json.load(f)
plugins = data.get("plugins")
if plugins is None:
    plugins = []
if isinstance(plugins, list) and "./plugins/server-icon" not in plugins:
    plugins.append("./plugins/server-icon")
data["plugins"] = plugins
with open(p, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write("\n")
PY

# Escribir MACHINE_PREFIX en el .env global de OpenCode del servidor.
ENVFILE="$CFG/.env"
[ -f "$ENVFILE" ] || : > "$ENVFILE"
cp "$ENVFILE" "$ENVFILE.bak-servericon-$(date +%Y%m%d-%H%M%S)"
if grep -q '^MACHINE_PREFIX=' "$ENVFILE"; then
  sed -i "s|^MACHINE_PREFIX=.*|MACHINE_PREFIX=$EMOJI|" "$ENVFILE"
else
  echo "MACHINE_PREFIX=$EMOJI" >> "$ENVFILE"
fi

echo "OK: plugin instalado en $DEST"
echo "OK: MACHINE_PREFIX=$EMOJI en $ENVFILE"
echo "Reinicia el servicio/contenedor de OpenCode para aplicar el .env."
