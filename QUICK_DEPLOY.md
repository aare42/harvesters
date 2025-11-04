# Quick Deploy Guide

## Fastest Way to Deploy (5 minutes)

### 1. Deploy Server to Railway

```bash
# Install Railway CLI (optional)
npm install -g @railway/cli
```

**Via GitHub (Easiest)**:
1. Push code to GitHub
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Select your repository
4. Set root directory: `server`
5. Done! Get your URL (e.g., `your-app.railway.app`)

**Your WebSocket URL**: `wss://your-app.railway.app`

### 2. Update Client Config

Edit `src/config.ts` line 21:
```typescript
// Replace this line:
return `wss://${window.location.hostname}:8080`;

// With your actual server URL:
return 'wss://your-app.railway.app';
```

### 3. Deploy Client to Netlify

```bash
# Build
npm run build

# Deploy (drag and drop method)
```

1. Go to https://netlify.com
2. Drag the whole `harvesters` folder to Netlify
3. Done!

OR connect GitHub repo (auto-deploys on push)

## That's it!

Open your Netlify URL in two browsers and play online!

---

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions and other hosting options.
