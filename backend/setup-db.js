/**
 * setup-db.js
 *
 * One-time database setup script.
 * Run: node setup-db.js
 *
 * This script:
 * 1. Creates the 'job_tracker' database if it doesn't exist
 * 2. Runs schema.sql to create all tables
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function setup() {
  // Step 1: Connect to the default 'postgres' database to create our DB
  const adminClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'postgres',
  });

  try {
    await adminClient.connect();
    console.log('✅ Connected to PostgreSQL');

    // Check if job_tracker db already exists
    const res = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = 'job_tracker'"
    );

    if (res.rows.length === 0) {
      await adminClient.query('CREATE DATABASE job_tracker');
      console.log('✅ Created database: job_tracker');
    } else {
      console.log('ℹ️  Database job_tracker already exists');
    }
  } catch (err) {
    console.error('❌ Failed to connect or create DB:', err.message);
    process.exit(1);
  } finally {
    await adminClient.end();
  }

  // Step 2: Connect to job_tracker and run schema
  const dbClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'job_tracker',
  });

  try {
    await dbClient.connect();

    const schemaPath = path.join(__dirname, 'src', 'db', 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    await dbClient.query(sql);
    console.log('✅ Schema applied — all tables created');
    console.log('\n🎉 Database setup complete! You can now run: npm run dev\n');
  } catch (err) {
    console.error('❌ Schema error:', err.message);
    process.exit(1);
  } finally {
    await dbClient.end();
  }
}

setup();
