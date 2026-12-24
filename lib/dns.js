import { DOMAIN, hostOf } from "./registry.js";

/** The comment on every record the sync makes. It never changes or deletes a record without it. */
export const MANAGED = "Managed by packages.blood";

/** Compares the registry with the zone, and returns the body of a Cloudflare batch request. */
export function planChanges(subdomains, records) {
  const managed = new Map();
  const others = new Map();
  for (const record of records) (record.comment === MANAGED ? managed : others).set(record.name, record);

  const changes = { deletes: [], patches: [], posts: [] };
  const conflicts = [];
  for (const [subdomain, target] of Object.entries(subdomains)) {
    const wanted = {
      type: "CNAME",
      name: `${subdomain}.${DOMAIN}`,
      content: hostOf(target),
      proxied: false, // Behind Cloudflare's proxy, GitHub Pages can't get or renew its certificate.
      ttl: 1, // Automatic.
      comment: MANAGED,
    };
    const other = others.get(wanted.name);
    const current = managed.get(wanted.name);
    managed.delete(wanted.name);
    if (other) conflicts.push(`${wanted.name} already has a ${other.type} record that packages.blood didn't make`);
    else if (!current) changes.posts.push(wanted);
    else if (Object.keys(wanted).some((key) => current[key] !== wanted[key])) changes.patches.push({ id: current.id, ...wanted });
  }
  if (conflicts.length > 0) throw new Error(conflicts.join("\n"));

  changes.deletes = [...managed.values()].map(({ id }) => ({ id }));
  return changes;
}

/** Makes the zone's records match the registry. */
export async function sync({ subdomains, zone, token, dryRun = false, api = "https://api.cloudflare.com/client/v4", log = console.log }) {
  const url = `${api}/zones/${zone}/dns_records`;

  const records = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { result, result_info } = await request(`${url}?per_page=100&page=${page}`, token);
    records.push(...result);
    pages = result_info.total_pages;
  }

  const changes = planChanges(subdomains, records);
  const names = new Map(records.map(({ id, name }) => [id, name]));
  for (const { id } of changes.deletes) log(`delete ${names.get(id)}`);
  for (const { name, content } of changes.patches) log(`update ${name} -> ${content}`);
  for (const { name, content } of changes.posts) log(`create ${name} -> ${content}`);

  if (Object.values(changes).every((list) => list.length === 0)) return log("DNS already matches subdomains.json");
  if (dryRun) return log("Dry run: nothing was changed");
  await request(`${url}/batch`, token, changes);
  log("Done");
}

async function request(url, token, body) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    const reasons = data?.errors?.map(({ code, message }) => `${message} (${code})`).join(", ");
    throw new Error(`Cloudflare answered ${response.status}: ${reasons || "no reason given"}`);
  }
  return data;
}
