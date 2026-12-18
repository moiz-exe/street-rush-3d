# STREET RUSH 3D

3D WebGL street racer (React + Three.js + Vite).

## Run locally
```
npm install
npm run dev          # http://localhost:3000
```

## Build
```
npm run build              # -> dist/index.html (single file). Use for GitHub Pages / itch.io
npm run build:crazygames   # -> street-rush-3d-crazygames.zip (same build + CrazyGames SDK)
```

## GitHub Pages
Repo -> Settings -> Pages -> **Source: GitHub Actions**. Push to `main`; the workflow in
`.github/workflows/deploy.yml` builds and deploys `dist/`.
(Do NOT use "Deploy from a branch": that serves the raw source, which browsers can't run.)

## CrazyGames
Upload `street-rush-3d-crazygames.zip` at https://developer.crazygames.com. The SDK is only
active on crazygames.com / localhost, so it never interferes with other hosts.
