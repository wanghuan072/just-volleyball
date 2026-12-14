import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) throw new Error('Set DATABASE_URL or POSTGRES_URL before running the migration.');

const sql = neon(url);
const migration = await readFile(new URL('../db/001-skin-likes.sql', import.meta.url), 'utf8');
const statements = migration.split(';').map(statement => statement.trim()).filter(Boolean);
try {
  await sql.transaction(statements.map(statement => sql.query(statement)));
  console.log('Skin voting tables are ready.');
} catch (error) {
  console.error('Skin voting migration failed.', error.code ?? 'Connection error');
  process.exitCode = 1;
}
