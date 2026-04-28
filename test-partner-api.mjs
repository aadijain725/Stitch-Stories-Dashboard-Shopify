import { readFileSync } from "fs";
import { request } from "https";

// Load .env manually (no dotenv dependency needed)
function loadEnv() {
  const env = {};
  try {
    const lines = readFileSync(".env", "utf-8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const [key, ...rest] = trimmed.split("=");
      env[key.trim()] = rest.join("=").trim();
    }
  } catch {
    console.error("Could not read .env file.");
    process.exit(1);
  }
  return env;
}

const env = loadEnv();
const API_KEY = env.SHOPIFY_PARTNER_API_KEY;
const ORG_ID = env.SHOPIFY_PARTNER_ORG_ID;

if (!API_KEY || !ORG_ID || ORG_ID === "YOUR_ORG_ID_HERE") {
  console.error(
    "\nMissing configuration in .env!\n" +
      "Please set SHOPIFY_PARTNER_ORG_ID to your organization ID.\n" +
      "Find it in your Partners Dashboard URL: https://partners.shopify.com/{org_id}/\n"
  );
  process.exit(1);
}

// Simple GraphQL query — fetches supported Partner API versions (no permissions required)
const query = `{
  publicApiVersions {
    handle
    supported
  }
}`;

const body = JSON.stringify({ query });
const options = {
  hostname: "partners.shopify.com",
  path: `/${ORG_ID}/api/2026-04/graphql.json`,
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Shopify-Access-Token": API_KEY,
    "Content-Length": Buffer.byteLength(body),
  },
};

console.log(`\nConnecting to Shopify Partner API...`);
console.log(`Endpoint: https://partners.shopify.com/${ORG_ID}/api/2026-04/graphql.json\n`);

const req = request(options, (res) => {
  let data = "";
  res.on("data", (chunk) => (data += chunk));
  res.on("end", () => {
    if (res.statusCode !== 200) {
      console.error(`HTTP ${res.statusCode}: ${data}`);
      process.exit(1);
    }
    const parsed = JSON.parse(data);
    if (parsed.errors) {
      console.error("GraphQL errors:", JSON.stringify(parsed.errors, null, 2));
      process.exit(1);
    }
    console.log("SUCCESS! Partner API is connected.\n");
    console.log("Supported Partner API versions:");
    const versions = parsed.data?.publicApiVersions ?? [];
    versions.forEach(({ handle, supported }) => {
      console.log(`  - ${handle}  ${supported ? "(supported)" : "(unsupported)"}`);
    });
  });
});

req.on("error", (err) => {
  console.error("Request failed:", err.message);
  process.exit(1);
});

req.write(body);
req.end();
