FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates && rm -rf /var/lib/apt/lists/*
COPY requirements-market.txt /tmp/requirements-market.txt
RUN python3 -m venv /opt/market-venv && /opt/market-venv/bin/pip install --no-cache-dir -r /tmp/requirements-market.txt
WORKDIR /app
COPY --chown=node:node package.json *.js *.css *.html ./
COPY --chown=node:node financial-seed.json ./
COPY --chown=node:node assets/fonts/ ./assets/fonts/
COPY --chown=node:node assets/brand/ ./assets/brand/
COPY --chown=node:node assets/documents/ ./assets/documents/
COPY --chown=node:node global-market-worker.py ./
USER node
ENV NODE_ENV=production PORT=4173
ENV PYTHON_BINARY=/opt/market-venv/bin/python GLOBAL_MARKET_CACHE=/app/data/global-market-cache XDG_CACHE_HOME=/tmp/yfinance
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4173)+'/api/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
