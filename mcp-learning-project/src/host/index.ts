import "dotenv/config";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { runAgent } from "./agent.js";

async function main(): Promise<void> {
  const client = new Client(
    { name: "porosh-learning-host", version: "1.0.0" },
    { capabilities: {} },
  );

  // The host launches the MCP server as a child process and communicates
  // with it over stdio. Run this command from the project root.
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "src/server/index.ts"],
    env: process.env as Record<string, string>,
    stderr: "inherit",
  });

  try {
    await client.connect(transport);
    console.log("MCP Host connected to Porosh Learning MCP Server.");

    const prompt = process.argv.slice(2).join(" ").trim()
      || "Use the add tool to calculate 125 + 375, then explain the result.";

    await runAgent(client, prompt);
  } finally {
    await client.close().catch(() => undefined);
  }
}

main().catch((error: unknown) => {
  console.error("\nHost failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
