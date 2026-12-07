# FixpointBench render harness (A1-M2). Build from the repo root:
#   pnpm harness:image
# Pinned by digest: Playwright 1.65.2 on Ubuntu 24.04 (noble), Chromium r1255 (159.0.8154.6), Node 26.
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5

ENV CI=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm install -g pnpm@12.26.0 && npm cache clean --force

# Bundled fonts: a fixed set copied out of the pinned image. Chromium sees only these
# (FONTCONFIG_FILE below), so rendering never depends on whatever else is installed.
RUN mkdir -p /opt/fixpoint/fonts /opt/fixpoint/fontcache \
 && cp /usr/share/fonts/truetype/liberation/Liberation*.ttf /opt/fixpoint/fonts/ \
 && cp /usr/share/fonts/truetype/noto/NotoColorEmoji.ttf /opt/fixpoint/fonts/ \
 && cp /usr/share/fonts/truetype/wqy/wqy-zenhei.ttc /opt/fixpoint/fonts/
COPY packages/render-harness/docker/fonts.conf /opt/fixpoint/fonts.conf
RUN FONTCONFIG_FILE=/opt/fixpoint/fonts.conf fc-cache -f \
 && FONTCONFIG_FILE=/opt/fixpoint/fonts.conf fc-list : family | sort -u

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ds-adapter/package.json packages/ds-adapter/
COPY packages/render-harness/package.json packages/render-harness/
RUN pnpm install --frozen-lockfile --filter "@fixpoint/render-harness..." --filter fixpoint

COPY packages/ds-adapter packages/ds-adapter
COPY packages/render-harness packages/render-harness
RUN pnpm --filter "@fixpoint/render-harness..." run build \
 && rm -rf /root/.cache /root/.local/share/pnpm

ENV NODE_ENV=production \
    HOME=/tmp/home \
    TMPDIR=/tmp \
    XDG_CONFIG_HOME=/tmp/home/.config \
    XDG_CACHE_HOME=/tmp/home/.cache \
    FONTCONFIG_FILE=/opt/fixpoint/fonts.conf

# Runs as an unprivileged user with a read-only root FS, no network, 1 GB memory
# (flags in src/docker.ts). Reads one job on stdin, writes one result line on stdout.
USER pwuser
ENTRYPOINT ["node", "/app/packages/render-harness/dist/cli/job.js"]
