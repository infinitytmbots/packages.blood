import { loadRegistry } from "../lib/registry.js";

try {
  console.log(`subdomains.json is fine: ${Object.keys(loadRegistry()).length} subdomains`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
