import fs from 'node:fs';
import path from 'node:path';

function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

async function main() {
  try {
    loadEnvFiles();
    if (!process.env.MONGODB_URI) {
      console.error(
        'Missing MONGODB_URI. Please create .env.local with MONGODB_URI=<your_mongodb_connection_string>.'
      );
      process.exit(1);
    }
    const { seedFullDemoData } = await import('../lib/seedEngine.js');
    console.log('Seeding Maharashtra Mother Tree Seed Sourcing database...');
    await seedFullDemoData();
    console.log('Seed completed successfully. Admin login: admin@gmail.com / admin123');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

main();
