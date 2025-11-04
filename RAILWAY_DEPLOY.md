# 🚂 Railway Deployment Guide

Deploy Harvesters (client + server together) to Railway in 5 minutes!

## What This Does

One Railway deployment hosts:
- **Web Server**: Serves game.html and JavaScript files
- **WebSocket Server**: Handles multiplayer connections
- **All on one URL**: `https://your-app.railway.app`

## Step-by-Step Deployment

### 1. Prerequisites

- GitHub account
- Railway account (free): https://railway.app
- Your code pushed to GitHub

### 2. Push to GitHub

```bash
# Initialize git if you haven't
git init
git add .
git commit -m "Ready for Railway deployment"

# Create GitHub repo and push
git remote add origin https://github.com/YOUR_USERNAME/harvesters.git
git branch -M main
git push -u origin main
```

### 3. Deploy to Railway

1. **Go to Railway**: https://railway.app
2. **Click**: "New Project"
3. **Select**: "Deploy from GitHub repo"
4. **Choose**: Your `harvesters` repository
5. **Configure**:
   - Click on the service → Settings
   - **Root Directory**: `server`
   - **Build Command**: `npm run build` (should auto-detect)
   - **Start Command**: `npm start` (should auto-detect)
6. **Deploy**: Railway will automatically build and deploy!

### 4. Get Your URL

- In Railway dashboard, your service will have a public URL
- Click "Generate Domain" if not already generated
- Your URL will be something like: `https://harvesters-production.up.railway.app`

### 5. Test Your Game!

1. **Open** your Railway URL in a browser
2. **Click** "🌐 Online Game" → "Quick Match"
3. **Open** the same URL in another browser/tab
4. **Click** "Quick Match" again
5. **Play!** Both players should see the same map and gameplay!

## Troubleshooting

### "File not found" error

- Check that build completed successfully in Railway logs
- Make sure root directory is set to `server`
- Check deployment logs for errors

### WebSocket connection fails

- Railway auto-provides HTTPS, so WebSocket uses `wss://`
- Check browser console for errors
- Make sure you're using the Railway URL, not `localhost`

### Build fails

Check Railway build logs:
1. In Railway dashboard → Deployments
2. Click on latest deployment
3. View logs
4. Common issues:
   - Missing dependencies: Railway runs `npm install` automatically
   - TypeScript errors: Check that code builds locally first

## Updating Your Deployment

Railway auto-deploys when you push to GitHub:

```bash
# Make changes
git add .
git commit -m "Update game"
git push

# Railway automatically redeploys!
```

## Cost

**Railway Free Tier**:
- $5 credit per month (500 hours)
- Your game uses minimal resources
- Usually enough for hobby projects!

**Paid Plan** ($5/month):
- Unlimited hours
- Worth it if you have active players

## Custom Domain (Optional)

1. **In Railway**: Project Settings → Domains
2. **Add** your custom domain (e.g., `harvesters.yourdomain.com`)
3. **Update DNS** records as shown by Railway
4. **Done!** Access game at your domain

## Local Testing Before Deploy

Test the combined server+client setup locally:

```bash
# Build for Railway (creates server/client folder)
npm run build:railway

# Start server
cd server
npm start

# Open browser
# Navigate to: http://localhost:8080/game.html
```

## Architecture

```
Railway Deployment:
├── HTTP Server (port 8080)
│   ├── Serves game.html, JavaScript, assets
│   └── WebSocket Server (same port)
│       └── Handles multiplayer connections
│
Users → https://your-app.railway.app
        ├── Load game in browser
        └── Connect to WebSocket on same URL
```

## Next Steps

After successful deployment:
1. **Share** your Railway URL with friends
2. **Test** multiplayer gameplay
3. **Monitor** in Railway dashboard (free analytics)
4. **Update** by pushing to GitHub
5. **Scale** if needed (Railway makes it easy!)

## Need Help?

- Check Railway logs for errors
- Test locally first: `npm run build:railway && cd server && npm start`
- Browser console shows client-side errors
- Server logs show server-side errors

---

**Congratulations!** 🎉 Your game is now live on the internet!
