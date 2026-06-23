#!/bin/bash
set -e

echo "🔨 Construyendo el bot..."
pnpm --filter @workspace/api-server run build

echo "📦 Creando paquete para Discloud..."
rm -rf discloud-package
mkdir -p discloud-package/dist

# Copiar archivos del build
cp artifacts/api-server/dist/index.mjs              discloud-package/dist/
cp artifacts/api-server/dist/pino-worker.mjs         discloud-package/dist/
cp artifacts/api-server/dist/pino-file.mjs           discloud-package/dist/
cp artifacts/api-server/dist/pino-pretty.mjs         discloud-package/dist/
cp artifacts/api-server/dist/thread-stream-worker.mjs discloud-package/dist/

# Crear package.json mínimo para Discloud
cat > discloud-package/package.json << 'EOF'
{
  "name": "inteligente-bot",
  "version": "1.0.0",
  "type": "module",
  "main": "start.mjs",
  "scripts": {
    "start": "node --enable-source-maps ./start.mjs"
  }
}
EOF

# Crear archivo de inicio
cat > discloud-package/start.mjs << 'EOF'
import './dist/index.mjs';
EOF

# Crear discloud.config
cat > discloud-package/discloud.config << 'EOF'
ID=inteligente-bot
MAIN=start.mjs
NAME=Inteligente Bot
DESCRIPTION=Bot de Discord con IA (Gemini)
VERSION=latest
RAM=512
AUTORESTART=true
TYPE=bot
EOF

# Crear ZIP
cd discloud-package
zip -r ../discloud-bot.zip .
cd ..

echo "✅ Listo! Archivo: discloud-bot.zip"
echo "📤 Súbelo en: https://discloud.app"
