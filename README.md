# ApnaGPS Scraper Service

24/7 GPS data scraper for ApnaGPS deployed on Render.com

## Features

- ✅ Scrapes BlackBuck GPS data every 30 seconds
- ✅ Stores data in MongoDB Atlas
- ✅ `/ping` endpoint for UptimeRobot
- ✅ Runs 24/7 on Render.com free tier

## Deploy to Render.com

### Method 1: GitHub (Recommended)

1. **Push to GitHub:**
   ```bash
   cd C:\Users\Admin\Desktop\GPS\fleet-tracker
   git init
   git add scraper-service/
   git commit -m "Add scraper service"
   git remote add origin YOUR_GITHUB_REPO_URL
   git push -u origin main
   ```

2. **Deploy on Render:**
   - Go to https://render.com
   - Click "New +" → "Web Service"
   - Connect your GitHub repo
   - Select `scraper-service` folder
   - Render will auto-detect settings from `render.yaml`

3. **Add Environment Variables:**
   ```
   MONGODB_URI=mongodb+srv://omjarhad711_db_user:iXAd9MmSlvNcjzPO@cluster0.kpsjkjq.mongodb.net/fleet-tracker
   BLACKBUCK_PHONE=8766577600
   BLACKBUCK_PASSWORD=Jarhad@6045
   ```

### Method 2: Manual Upload

1. Go to https://render.com
2. New + → Web Service
3. Build from Docker or Node
4. Upload this folder
5. Add environment variables

## Setup UptimeRobot

1. Go to https://uptimerobot.com (create free account)
2. Add New Monitor:
   - **Monitor Type:** HTTP(s)
   - **Friendly Name:** ApnaGPS Scraper
   - **URL:** `https://YOUR-APP.onrender.com/ping`
   - **Monitoring Interval:** 5 minutes
3. Save!

## Test Locally

```bash
cd scraper-service
npm install
# Create .env file with your credentials
npm start
```

Open http://localhost:3000/ping

## Endpoints

- `GET /ping` - Health check (for UptimeRobot)
- `GET /health` - Detailed status

## How It Works

1. Express server starts on port 3000
2. Scraper runs immediately on startup
3. Then repeats every 30 seconds
4. UptimeRobot pings `/ping` every 5 minutes
5. This keeps Render.com awake 24/7 (no sleep!)

## Free Tier Limits

- ✅ 750 hours/month (enough for 24/7)
- ✅ 100 GB bandwidth
- ⚠️ Sleeps after 15 min without requests (UptimeRobot prevents this!)

## Troubleshooting

**Scraper not running?**
- Check Render logs
- Verify environment variables
- Check MongoDB connection

**Render sleeping?**
- Verify UptimeRobot is pinging
- Check ping interval (must be < 15 min)

**Browser errors?**
- Render free tier supports Playwright
- headless: false works with Xvfb (auto-installed)
