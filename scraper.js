import { chromium } from 'playwright';
import { MongoClient } from 'mongodb';
import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

let isRunning = false;
let lastUpdate = null;
let stats = { runs: 0, errors: 0, records: 0 };

// Health endpoint for UptimeRobot
app.get('/ping', (req, res) => {
  res.json({ 
    status: 'ok', 
    lastUpdate, 
    stats,
    uptime: process.uptime() 
  });
});

app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    scraper: isRunning ? 'running' : 'idle',
    lastUpdate,
    stats
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Scraper service running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/ping`);
});

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);
let db, positionsCollection, trucksCollection;

async function connectDB() {
  await mongoClient.connect();
  db = mongoClient.db('fleet-tracker');
  positionsCollection = db.collection('positions');
  trucksCollection = db.collection('trucks');
  console.log('✅ MongoDB connected');
}

// Scraper logic
async function scrapeTruckData() {
  if (isRunning) {
    console.log('⏭️ Scraper already running, skipping...');
    return;
  }

  isRunning = true;
  console.log(`\n🔄 Starting scrape run #${stats.runs + 1} at ${new Date().toISOString()}`);

  let browser;
  try {
    browser = await chromium.launch({ 
      headless: false,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    });

    const page = await context.newPage();
    const capturedData = [];

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('tracking') || url.includes('gps') || url.includes('vehicle')) {
        try {
          const contentType = response.headers()['content-type'] || '';
          if (contentType.includes('application/json')) {
            const data = await response.json();
            if (data.list && Array.isArray(data.list)) {
              capturedData.push(...data.list);
            }
          }
        } catch (err) {}
      }
    });

    // Login
    await page.goto(process.env.BLACKBUCK_PORTAL_URL + '/sign-in');
    await page.waitForSelector('input[type="number"]', { timeout: 30000 });
    
    const passwordVisible = await page.locator('input[type="password"]').isVisible().catch(() => false);
    if (!passwordVisible) {
      await page.getByText('Login with password').first().click();
      await page.waitForTimeout(500);
    }

    await page.fill('input[type="number"]', process.env.BLACKBUCK_PHONE);
    await page.fill('input[type="password"]', process.env.BLACKBUCK_PASSWORD);
    await page.getByRole('button', { name: 'LOG IN', exact: true }).click();
    await page.waitForURL(/\/boss\/(fastag|gps)/, { timeout: 60000 });
    await page.waitForLoadState('networkidle');

    // Go to GPS page
    await page.goto(process.env.BLACKBUCK_PORTAL_URL + '/gps');
    await page.waitForTimeout(5000);

    // Save to MongoDB
    if (capturedData.length > 0) {
      for (const truck of capturedData) {
        const truckNo = truck.truck_no || truck.truckNo;
        
        // Upsert truck
        await trucksCollection.updateOne(
          { registration: truckNo },
          { 
            $set: { 
              registration: truckNo,
              imei: truck.imei,
              lastSeen: new Date()
            }
          },
          { upsert: true }
        );

        // Insert position
        await positionsCollection.insertOne({
          truckId: truckNo,
          registration: truckNo,
          location: {
            type: 'Point',
            coordinates: [truck.lng || truck.longitude, truck.lat || truck.latitude]
          },
          address: truck.address,
          speed: truck.current_speed || 0,
          heading: 0,
          status: truck.status || 'UNKNOWN',
          ignitionStatus: truck.ignition_status || 'UNKNOWN',
          signal: truck.signal,
          timestamp: new Date()
        });
      }

      stats.records += capturedData.length;
      console.log(`✅ Saved ${capturedData.length} truck records`);
    }

    lastUpdate = new Date().toISOString();
    stats.runs++;
    
    await browser.close();
  } catch (error) {
    console.error('❌ Scraper error:', error.message);
    stats.errors++;
    if (browser) await browser.close();
  } finally {
    isRunning = false;
  }
}

// Start scraping loop
async function startScraperLoop() {
  await connectDB();
  
  // Run immediately
  await scrapeTruckData();
  
  // Then run every 30 seconds
  setInterval(async () => {
    await scrapeTruckData();
  }, 30000);
}

startScraperLoop().catch(console.error);
