// Keeps a Supabase free-tier project from being paused.
// Runs a real query against the database (Node 18+ has fetch built in).

const url = process.env.SUPABASE_URL || "https://mirblkecylzcvxagieyn.supabase.co";
const key =
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_qZZbsO6QbX2nHyppwohHZg_m72q3waq";
const table = process.env.SUPABASE_TABLE || "products";

if (!url || !key || !table) {
  console.error("Missing SUPABASE_URL, SUPABASE_ANON_KEY or SUPABASE_TABLE");
  process.exit(1);
}

async function ping() {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  });

  if (!res.ok) {
    console.error(`Ping failed: ${res.status} ${await res.text()}`);
    process.exit(1);
  }

  console.log(`Ping OK at ${new Date().toISOString()}`);
}

ping().catch((err) => {
  console.error(err);
  process.exit(1);
});
