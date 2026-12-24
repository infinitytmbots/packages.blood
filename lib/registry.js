import { readFileSync } from "node:fs";

export const DOMAIN = "bloodpkgs.org";

/** Names that mail, name servers and the site itself use, or that could pass for them. */
const RESERVED = new Set(
  "account admin api autoconfig autodiscover blog cdn docs email ftp help imap login mail mta-sts ns ns1 ns2 packages pop registry smtp status support webmail www".split(" "),
);

const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const NAME = new RegExp(`^(?!xn--)${LABEL}$`);
const HOSTNAME = new RegExp(`^(?:${LABEL}\\.)+(?=[a-z])${LABEL}$`, "i");
const GITHUB_PROJECT = new RegExp(`^${LABEL}\\.github\\.io/[a-z0-9._-]+$`, "i");

/** The host in a target such as "owner.github.io/repository", which is what DNS points at. */
export function hostOf(target) {
  return target.split("/")[0].toLowerCase();
}

/** Reads the text of subdomains.json. Throws an error that lists every problem in it. */
export function parseRegistry(text) {
  let subdomains;
  try {
    subdomains = JSON.parse(text);
  } catch (error) {
    throw new Error(`subdomains.json is not valid JSON: ${error.message}`);
  }
  if (typeof subdomains !== "object" || subdomains === null || Array.isArray(subdomains)) {
    throw new Error("subdomains.json must be an object of names and targets");
  }

  const problems = Object.entries(subdomains).flatMap(([name, target]) => {
    if (!NAME.test(name)) return [`"${name}" is not a valid subdomain: use a-z, 0-9 and hyphens`];
    if (RESERVED.has(name)) return [`${name}: this name is reserved`];
    if (!isTarget(target)) return [`${name}: must point to "OWNER.github.io/REPOSITORY", or to a host such as "docs.example.com"`];
    return [];
  });
  // Only a file that is otherwise right can be compared with how it should look.
  if (problems.length === 0) problems.push(...layoutProblems(text, subdomains));
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return subdomains;
}

export function loadRegistry() {
  return parseRegistry(readFileSync(new URL("../subdomains.json", import.meta.url), "utf8"));
}

function isTarget(target) {
  if (typeof target !== "string") return false;
  if (!HOSTNAME.test(target) && !GITHUB_PROJECT.test(target)) return false;
  return !`.${hostOf(target)}`.endsWith(`.${DOMAIN}`);
}

/**
 * Compares the text with how the same subdomains are written out. This also finds a name that is in
 * the file twice, where JSON keeps the last one and so would hand an existing name to someone else.
 */
function layoutProblems(text, subdomains) {
  const sorted = Object.fromEntries(Object.keys(subdomains).sort().map((name) => [name, subdomains[name]]));
  const expected = (JSON.stringify(sorted, null, 2) + "\n").split("\n");
  const actual = text.split("\n");
  if (actual.join("\n") === expected.join("\n")) return [];

  const length = Math.max(actual.length, expected.length);
  const line = Array.from({ length }, (_, index) => index).find((index) => actual[index] !== expected[index]);
  return [
    `subdomains.json, line ${line + 1}: expected ${JSON.stringify(expected[line] ?? "")}, found ${JSON.stringify(actual[line] ?? "")}. ` +
      "Names must be in alphabetical order with no duplicate, one on each line, indented by two spaces.",
  ];
}
