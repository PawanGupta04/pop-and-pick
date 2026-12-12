require('dotenv').config();

const { connectDB, disconnectDB } = require('../config/db');
const { seedKolkataCatalog } = require('./seedDatabase');
const { reconcileStartupDatabase } = require('../utils/adminPromotion');

async function runSeed() {
  await connectDB();
  const summary = await seedKolkataCatalog({ resetCatalog: true });
  await reconcileStartupDatabase();
  console.log('[Seed CLI] Completed successfully:', summary);
  await disconnectDB();
}

runSeed()
  .then(() => {
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[Seed CLI Failed]', err);
    try {
      await disconnectDB();
    } catch {
      // Ignore disconnect cleanup errors
    }
    process.exit(1);
  });
