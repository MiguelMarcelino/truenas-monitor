import { readFile, writeFile } from "node:fs/promises";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
const databaseName = "truenas-monitor";

if (!accountId || !apiToken) {
  throw new Error(
    "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required to configure D1."
  );
}

async function cloudflareRequest(path, options = {}) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    }
  );
  const body = await response.json();

  if (!response.ok || !body.success) {
    const errors = (body.errors ?? [])
      .map((error) => `${error.code}: ${error.message}`)
      .join("; ");
    throw new Error(
      `Cloudflare D1 API request failed (${response.status})${errors ? `: ${errors}` : ""}`
    );
  }
  return body;
}

async function findDatabase() {
  const databases = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const response = await cloudflareRequest(
      `/d1/database?page=${page}&per_page=100`
    );
    databases.push(...response.result);
    totalPages = Math.ceil(
      response.result_info.total_count / response.result_info.per_page
    );
    page += 1;
  }

  const matches = databases.filter((database) => database.name === databaseName);
  if (matches.length > 1) {
    throw new Error(`More than one D1 database is named "${databaseName}".`);
  }
  return matches[0];
}

let database = await findDatabase();
if (!database) {
  const response = await cloudflareRequest("/d1/database", {
    method: "POST",
    body: JSON.stringify({ name: databaseName }),
  });
  database = response.result;
  console.log(`Created D1 database "${databaseName}".`);
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!uuidPattern.test(database.uuid)) {
  throw new Error(`Cloudflare returned an invalid D1 UUID for "${databaseName}".`);
}

const configPath = new URL("../wrangler.jsonc", import.meta.url);
const config = await readFile(configPath, "utf8");
const bindingPattern = /("binding"\s*:\s*"DB"[\s\S]*?"database_id"\s*:\s*")[^"]+(")/;
if (!bindingPattern.test(config)) {
  throw new Error('Could not find the "DB" D1 binding in wrangler.jsonc.');
}

const configured = config.replace(bindingPattern, `$1${database.uuid}$2`);
await writeFile(configPath, configured);
console.log(`Configured D1 binding "DB" with database "${databaseName}".`);
