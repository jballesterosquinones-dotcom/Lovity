import pg from "pg";
const c = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await c.connect();
for (const sql of process.argv.slice(2)) console.table((await c.query(sql)).rows);
await c.end();
