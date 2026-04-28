import { readFileSync } from "fs";
import { request } from "https";

function loadEnv() {
  const env = {};
  const lines = readFileSync(".env", "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, ...rest] = trimmed.split("=");
    env[key.trim()] = rest.join("=").trim();
  }
  return env;
}

const env = loadEnv();
const API_KEY = env.SHOPIFY_PARTNER_API_KEY;
const ORG_ID = env.SHOPIFY_PARTNER_ORG_ID;
const STORE = env.SHOPIFY_STORE_DOMAIN;

// Step 1: verify store is reachable
function checkStore() {
  return new Promise((resolve) => {
    const req = request(
      { hostname: STORE, path: "/", method: "HEAD", timeout: 5000 },
      (res) => resolve({ reachable: true, status: res.statusCode })
    );
    req.on("error", () => resolve({ reachable: false }));
    req.on("timeout", () => resolve({ reachable: false }));
    req.end();
  });
}

// Step 2: query Partner API for transactions on this store (tests "View financials" permission)
function queryPartnerAPI(query) {
  return new Promise((resolve, reject) => {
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
    const req = request(options, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve(JSON.parse(data)));
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

console.log(`\nChecking store: ${STORE}\n`);

const storeCheck = await checkStore();
if (storeCheck.reachable) {
  console.log(`Store is reachable (HTTP ${storeCheck.status})`);
} else {
  console.log(`Store NOT reachable — check the domain is correct`);
}

console.log(`\nQuerying Partner API for app events on ${STORE}...`);
const result = await queryPartnerAPI(`{
  transactions(first: 5, myshopifyDomain: "${STORE.replace(".myshopify.com", "")}") {
    edges {
      node {
        id
        createdAt
      }
    }
  }
}`);

if (result.errors) {
  const msg = result.errors[0]?.message ?? "";
  if (msg.toLowerCase().includes("not authorized") || msg.toLowerCase().includes("permission")) {
    console.log(`Partner API note: "View financials" permission not granted on this API key.`);
    console.log(`That's fine — we can still use the Admin API with an access token.\n`);
  } else {
    console.log(`Partner API response:`, JSON.stringify(result.errors, null, 2));
  }
} else {
  const txns = result.data?.transactions?.edges ?? [];
  if (txns.length === 0) {
    console.log(`No transactions found for this store (dev stores typically have none).`);
  } else {
    console.log(`Found ${txns.length} transaction(s):`);
    txns.forEach(({ node }) => console.log(`  - ${node.id} @ ${node.createdAt}`));
  }
}

console.log(`
--------------------------------------------
Next step: Admin API access token needed.

To get it:
  1. Partners Dashboard → Apps → Stitch Stories Data Hub
  2. Click "Select store" or "Test on development store"
  3. Choose stitch-stories-8967 and install
  4. The access token appears in the OAuth callback (or Shopify CLI output)

Alternatively — go to:
  https://stitch-stories-8967.myshopify.com/admin/apps
  and check if the app is already installed.
--------------------------------------------
`);
