import { sync } from "../lib/dns.js";
import { loadRegistry } from "../lib/registry.js";

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ZONE_ID: zone } = process.env;

try {
  if (!token || !zone) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID must both be set");
  await sync({ subdomains: loadRegistry(), zone, token, dryRun: process.argv.includes("--dry-run") });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
