# 🌾 Harvesters - Deployment Guide

This guide will help you deploy Harvesters to the web.

## Overview

- **Server** (WebSocket): Deploy to Railway, Render, or Fly.io
- **Client** (Static files): Deploy to GitHub Pages, Netlify, or Vercel

## Option 1: Railway (Recommended - Easiest)

### Deploy Server to Railway

1. **Create Railway account**: https://railway.app
2. **Install Railway CLI** (optional):
   ```bash
   npm install -g @railway/cli
   ```

3. **Deploy via GitHub** (easiest):
   - Push your code to GitHub
   - Go to Railway dashboard
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Railway will auto-detect `server/package.json`
   - Set root directory to `server`
   - Railway will automatically deploy!

4. **Get your WebSocket URL**:
   - In Railway dashboard, find your service URL (e.g., `your-app.railway.app`)
   - Your WebSocket URL will be: `wss://your-app.railway.app`

### Deploy Client to Netlify

1. **Build the client**:
   ```bash
   npm run build
   ```

2. **Create `netlify.toml`** in project root (already created if not exists)

3. **Deploy**:
   - Go to https://netlify.com
   - Drag and drop the entire project folder
   - OR connect your GitHub repo
   - Netlify will auto-deploy

4. **Set Environment Variable**:
   - In Netlify dashboard → Site settings → Environment variables
   - Add: `VITE_WS_URL` = `wss://your-railway-app.railway.app`
   - Redeploy

## Option 2: Render.com

### Deploy Server to Render

1. **Create account**: https://render.com
2. **New Web Service** → Connect your GitHub repo
3. **Settings**:
   - Root Directory: `server`
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
4. **Deploy** - Render will give you a URL like `your-app.onrender.com`
5. WebSocket URL: `wss://your-app.onrender.com`

### Deploy Client to Render (Static Site)

1. **New Static Site** → Connect GitHub
2. **Settings**:
   - Build Command: `npm run build`
   - Publish Directory: `dist`
3. **Environment Variables**:
   - Add: `VITE_WS_URL` = `wss://your-render-server.onrender.com`

## Option 3: GitHub Pages (Client only)

1. **Build**:
   ```bash
   npm run build
   ```

2. **Deploy to gh-pages**:
   ```bash
   npm install -g gh-pages
   gh-pages -d dist
   ```

3. **Enable GitHub Pages** in repository settings

4. **Update WebSocket URL**:
   - Edit `src/config.ts`
   - Hardcode your server URL:
   ```typescript
   wsUrl: 'wss://your-railway-app.railway.app'
   ```

## Environment Variables

### Server
- `PORT` - Port number (auto-set by hosting platforms)

### Client
- `VITE_WS_URL` - WebSocket server URL (e.g., `wss://your-app.railway.app`)

## Testing Your Deployment

1. Open your deployed client URL in two browser tabs
2. Click "Online Game" → "Quick Match" in both
3. Both players should connect and see the same map
4. Test gameplay!

## Troubleshooting

### "Could not connect to server"
- Check that server is running (visit server URL in browser, should see "Cannot GET /")
- Verify WebSocket URL is correct (`wss://` for HTTPS, `ws://` for HTTP)
- Check browser console for errors

### Maps are different
- Make sure both clients loaded after the latest deployment
- Hard refresh: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)

### Timer desync
- This is normal with high network latency (±1-2 seconds acceptable)

## Custom Domain (Optional)

### For Railway:
1. Railway dashboard → Settings → Domains
2. Add your custom domain
3. Update DNS records as shown

### For Netlify:
1. Site settings → Domain management
2. Add custom domain
3. Configure DNS

## Cost

- **Railway**: Free tier includes 500 hours/month ($5 credit)
- **Render**: Free tier (sleeps after 15 min of inactivity)
- **Netlify/Vercel**: Free for static sites
- **GitHub Pages**: Free

## Recommended Setup

🎯 **Best for beginners**:
- Server: Railway.app (auto-sleep, wake on connection)
- Client: Netlify (instant global CDN)

🎯 **Best for production**:
- Server: Railway (paid) or Fly.io
- Client: Vercel or Cloudflare Pages
- Custom domain for both

---

**Need help?** Check the console logs - both server and client log important connection info!
