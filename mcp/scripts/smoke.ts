import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

/**
 * Vérification manuelle : démarre le serveur MCP compilé, liste ses outils et
 * appelle chaque outil en lecture. Nécessite une instance Duka et un compte.
 */
const baseUrl = process.env.DUKA_BASE_URL ?? "http://localhost:3000";
const email = process.env.DUKA_EMAIL ?? "patron@duka.demo";
const password = process.env.DUKA_PASSWORD ?? "duka1234";
const serverPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));

const transport = new StdioClientTransport({
  command: "node",
  args: [serverPath],
  env: {
    ...process.env,
    DUKA_BASE_URL: baseUrl,
    DUKA_EMAIL: email,
    DUKA_PASSWORD: password,
  } as Record<string, string>,
});

const client = new Client({ name: "duka-mcp-smoke", version: "0.1.0" });

function firstText(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const content = (result as { content?: { type: string; text?: string }[] })
    .content;
  const text = content?.find((item) => item.type === "text")?.text;
  return text ?? JSON.stringify(result);
}

async function main() {
  await client.connect(transport);
  const tools = await client.listTools();
  console.log(
    "Outils :",
    tools.tools.map((tool) => tool.name).join(", "),
  );

  const calls: [string, Record<string, unknown>][] = [
    ["get_shop_summary", {}],
    ["search_products", { query: "riz", limit: 3 }],
    ["get_stock", { sku: "RIZ-5" }],
    ["list_low_stock_products", { limit: 5 }],
    ["get_daily_sales", {}],
    ["list_recent_sales", { limit: 3 }],
  ];

  for (const [name, args] of calls) {
    const result = await client.callTool({ name, arguments: args });
    const text = firstText(result);
    console.log(`\n--- ${name} ---`);
    console.log(text.length > 700 ? `${text.slice(0, 700)}…` : text);
  }

  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
