import { readFileSync } from "fs";
import { URLSearchParams } from "node:url";

// Load .env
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
const SHOP = env.SHOPIFY_SHOP;
const CLIENT_ID = env.SHOPIFY_CLIENT_ID;
const CLIENT_SECRET = env.SHOPIFY_CLIENT_SECRET;
const API_VERSION = env.SHOPIFY_API_VERSION ?? "2026-04";

if (!SHOP || !CLIENT_ID || !CLIENT_SECRET) {
  throw new Error("Set SHOPIFY_SHOP, SHOPIFY_CLIENT_ID, and SHOPIFY_CLIENT_SECRET in .env");
}

// Token cache (24h lifetime per Shopify docs)
let token = null;
let tokenExpiresAt = 0;

async function getToken() {
  if (token && Date.now() < tokenExpiresAt - 60_000) return token;

  console.log(`Requesting access token for ${SHOP}.myshopify.com...`);
  const response = await fetch(
    `https://${SHOP}.myshopify.com/admin/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Token request failed: ${response.status} — ${text}`);
  }

  const { access_token, expires_in, scope } = await response.json();
  token = access_token;
  tokenExpiresAt = Date.now() + expires_in * 1000;
  console.log(`Token acquired (scopes: ${scope}, expires in ${Math.round(expires_in / 3600)}h)\n`);
  return token;
}

async function graphql(query, variables = {}) {
  const response = await fetch(
    `https://${SHOP}.myshopify.com/admin/api/${API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": await getToken(),
      },
      body: JSON.stringify({ query, variables }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GraphQL request failed: ${response.status} — ${text}`);
  }

  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(`GraphQL errors: ${JSON.stringify(errors, null, 2)}`);
  return data;
}

async function main() {
  // 1. Shop info
  console.log("--- Shop Info ---");
  const shopData = await graphql(`{
    shop {
      name
      myshopifyDomain
      primaryDomain { url }
      currencyCode
      plan { displayName }
    }
  }`);
  console.log(JSON.stringify(shopData.shop, null, 2));

  // 2. Products
  console.log("\n--- Products (first 5) ---");
  const products = await graphql(`{
    products(first: 5) {
      edges { node { id title handle status totalInventory } }
    }
  }`);
  const productList = products.products.edges;
  if (productList.length === 0) {
    console.log("(no products yet — dev store is empty)");
  } else {
    productList.forEach(({ node }) =>
      console.log(`  - ${node.title} (${node.status}, inventory: ${node.totalInventory})`)
    );
  }

  // 3. Orders
  console.log("\n--- Orders (first 5) ---");
  const orders = await graphql(`{
    orders(first: 5) {
      edges { node { id name displayFinancialStatus totalPriceSet { shopMoney { amount currencyCode } } } }
    }
  }`);
  const orderList = orders.orders.edges;
  if (orderList.length === 0) {
    console.log("(no orders yet)");
  } else {
    orderList.forEach(({ node }) => {
      const m = node.totalPriceSet.shopMoney;
      console.log(`  - ${node.name} | ${node.displayFinancialStatus} | ${m.amount} ${m.currencyCode}`);
    });
  }

  // 4. Customers
  console.log("\n--- Customers (first 5) ---");
  const customers = await graphql(`{
    customers(first: 5) {
      edges { node { id displayName email numberOfOrders } }
    }
  }`);
  const customerList = customers.customers.edges;
  if (customerList.length === 0) {
    console.log("(no customers yet)");
  } else {
    customerList.forEach(({ node }) =>
      console.log(`  - ${node.displayName} <${node.email ?? "no email"}> | ${node.numberOfOrders} orders`)
    );
  }

  console.log("\nAdmin API connected successfully.");
}

main().catch((err) => {
  console.error("\nFAILED:", err.message);
  process.exitCode = 1;
});
