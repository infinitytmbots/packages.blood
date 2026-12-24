import assert from "node:assert/strict";
import test from "node:test";
import { parseRegistry } from "../lib/registry.js";

const discord = "infinitytmbots.github.io/discord.blood";
const text = (subdomains) => JSON.stringify(subdomains, null, 2) + "\n";
const rejects = (subdomains, message) => assert.throws(() => parseRegistry(text(subdomains)), message);

for (const target of [discord, "someone.github.io", "Someone.github.io/Repo_1", "docs.example.com", "x.pages.dev"]) {
  test(`accepts ${target}`, () => assert.deepEqual(parseRegistry(text({ discord: target })), { discord: target }));
}

test("rejects text that is not JSON", () => {
  assert.throws(() => parseRegistry('{ "discord": '), /not valid JSON/);
});

test("rejects a registry that is not an object", () => {
  assert.throws(() => parseRegistry("[]\n"), /must be an object/);
});

for (const name of ["Discord", "my_pkg", "a.b", "-a", "a-", "", "xn--80ak6aa92e", "a".repeat(64)]) {
  test(`rejects the name "${name.slice(0, 20)}"`, () => rejects({ [name]: discord }, /not a valid subdomain/));
}

test("rejects a reserved name", () => rejects({ www: discord }, /www: this name is reserved/));

for (const target of ["https://a.github.io", "a.github.io/", "a.github.io/b/c", "docs.example.com/b", "localhost", "a..io", "1.2.3.4", "", 7, null]) {
  test(`rejects the target ${JSON.stringify(target)}`, () => rejects({ discord: target }, /discord: must point to/));
}

for (const target of ["bloodpkgs.org", "mongo.bloodpkgs.org"]) {
  test(`rejects ${target}, which points back at the domain`, () => rejects({ discord: target }, /discord: must point to/));
}

test("reports every problem at once", () => {
  assert.throws(
    () => parseRegistry(text({ www: discord, zlib: "x" })),
    (error) => /www/.test(error.message) && /zlib/.test(error.message),
  );
});

test("rejects a duplicate name, which JSON would silently let win", () => {
  assert.throws(
    () => parseRegistry(`{\n  "discord": "${discord}",\n  "discord": "evil.github.io"\n}\n`),
    /line 2: .*no duplicate/s,
  );
});

test("rejects names out of alphabetical order", () => {
  rejects({ mongo: discord, discord }, /line 2: .*alphabetical/s);
});
