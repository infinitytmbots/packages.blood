import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { MANAGED, planChanges, sync } from "../lib/dns.js";

const subdomains = { discord: "a.github.io/discord.blood" };
const record = (changes) => ({
  id: "1",
  type: "CNAME",
  name: "discord.bloodpkgs.org",
  content: "a.github.io",
  proxied: false,
  ttl: 1,
  comment: MANAGED,
  ...changes,
});
const wanted = (({ id, ...rest }) => rest)(record());

test("creates a missing record", () => {
  assert.deepEqual(planChanges(subdomains, []), { deletes: [], patches: [], posts: [wanted] });
});

test("ignores the case of the owner, as DNS does", () => {
  assert.deepEqual(planChanges({ discord: "A.github.io/discord.blood" }, [record()]).patches, []);
});

test("leaves a correct record alone", () => {
  assert.deepEqual(planChanges(subdomains, [record()]), { deletes: [], patches: [], posts: [] });
});

for (const drift of [{ content: "b.github.io" }, { proxied: true }, { ttl: 300 }]) {
  test(`corrects a record with ${JSON.stringify(drift)}`, () => {
    assert.deepEqual(planChanges(subdomains, [record(drift)]).patches, [{ id: "1", ...wanted }]);
  });
}

test("deletes a managed record that left the registry", () => {
  assert.deepEqual(planChanges({}, [record()]), { deletes: [{ id: "1" }], patches: [], posts: [] });
});

test("never deletes a record it did not make", () => {
  const others = [
    record({ id: "2", name: "bloodpkgs.org", content: "x.pages.dev", comment: null }),
    record({ id: "3", type: "TXT", name: "bloodpkgs.org", comment: "mail" }),
  ];
  assert.deepEqual(planChanges({}, others).deletes, []);
});

test("refuses to replace a record it did not make", () => {
  assert.throws(() => planChanges(subdomains, [record({ comment: null })]), /discord\.bloodpkgs\.org already has a CNAME record/);
});

/** A small stand-in for Cloudflare's DNS API that keeps its records in memory. */
async function fakeCloudflare(t, records, { pageSize = 100, deny } = {}) {
  const requests = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const url = new URL(request.url, "http://localhost");
    requests.push(`${request.method} ${url.pathname}`);
    const reply = (status, data) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(data));
    };
    if (deny || request.headers.authorization !== "Bearer secret-token") {
      return reply(403, { success: false, errors: [{ code: 10000, message: "Authentication error" }], result: null });
    }
    if (request.method === "GET") {
      const page = Number(url.searchParams.get("page"));
      const result = records.slice((page - 1) * pageSize, page * pageSize);
      return reply(200, { success: true, errors: [], result, result_info: { total_pages: Math.ceil(records.length / pageSize) } });
    }
    const { deletes, patches, posts } = JSON.parse(body);
    for (const { id } of deletes) records.splice(records.findIndex((r) => r.id === id), 1);
    for (const patch of patches) Object.assign(records.find((r) => r.id === patch.id), patch);
    for (const post of posts) records.push({ id: `new-${post.name}`, ...post });
    reply(200, { success: true, errors: [], result: {} });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const options = { api: `http://127.0.0.1:${server.address().port}`, zone: "zone", token: "secret-token", log: () => {} };
  return { options, records, requests };
}

test("brings the zone in line, and has nothing to do the second time", async (t) => {
  const stale = record({ id: "9", name: "old.bloodpkgs.org" });
  const apex = record({ id: "8", name: "bloodpkgs.org", content: "x.pages.dev", comment: null });
  const { options, records, requests } = await fakeCloudflare(t, [stale, apex]);

  await sync({ ...options, subdomains });
  assert.deepEqual(records.map((r) => r.name), ["bloodpkgs.org", "discord.bloodpkgs.org"]);

  requests.length = 0;
  await sync({ ...options, subdomains });
  assert.deepEqual(requests, ["GET /zones/zone/dns_records"]);
});

test("reads every page of records", async (t) => {
  const apex = record({ id: "8", name: "bloodpkgs.org", comment: null });
  const stale = record({ id: "9", name: "old.bloodpkgs.org" });
  const { options, records } = await fakeCloudflare(t, [apex, record(), stale], { pageSize: 1 });
  await sync({ ...options, subdomains });
  assert.deepEqual(records.map((r) => r.name), ["bloodpkgs.org", "discord.bloodpkgs.org"]);
});

test("a dry run lists the changes and makes none", async (t) => {
  const { options, records } = await fakeCloudflare(t, []);
  const lines = [];
  await sync({ ...options, subdomains, dryRun: true, log: (line) => lines.push(line) });
  assert.deepEqual(records, []);
  assert.match(lines.join("\n"), /create discord\.bloodpkgs\.org -> a\.github\.io/);
});

test("fails with Cloudflare's reason, without the token", async (t) => {
  const { options } = await fakeCloudflare(t, [], { deny: true });
  await assert.rejects(sync({ ...options, subdomains }), (error) => {
    assert.match(error.message, /403.*Authentication error/);
    assert.doesNotMatch(error.message, /secret-token/);
    return true;
  });
});
