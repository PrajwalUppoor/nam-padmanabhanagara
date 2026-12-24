import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawConnUrl = (process.env.SUPABASE_CONNECTION_URL || process.env.SUPABSE_CONNECTION_URL || '');
const dbPass = process.env.SUPABASE_DB_PASS || '';
const connectionString = rawConnUrl.replace('[YOUR-PASSWORD]', dbPass);

const pool = new pg.Pool({ connectionString, ssl: { rejectUnauthorized: false } });

async function main() {
  try {
    const res = await pool.query(`
      SELECT * 
      FROM places 
      WHERE display_name IS NOT NULL
      LIMIT 80
    `);
    console.log(JSON.stringify(res.rows.map(r => ({
      id: r.id,
      name: r.display_name,
      name_kn: r.display_name_kn,
      type: r.primary_type,
      lat: r.lat,
      lng: r.lng,
      rating: r.rating,
      user_rating_count: r.user_rating_count,
      address: r.formatted_address
    })), null, 2));
  } catch (err) {
    console.error('Error fetching places:', err);
  } finally {
    await pool.end();
  }
}

main();
