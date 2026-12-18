import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

type Note = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
};

const notes: Note[] = [];
let nextNoteId = 1;

const server = new McpServer({
  name: "porosh-learning-server",
  version: "1.0.0",
});

server.registerTool(
  "add",
  {
    title: "Add numbers",
    description: "Add two numbers and return their sum.",
    inputSchema: {
      a: z.number().describe("First number"),
      b: z.number().describe("Second number"),
    },
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: String(a + b) }],
  }),
);

server.registerTool(
  "multiply",
  {
    title: "Multiply numbers",
    description: "Multiply two numbers and return the product.",
    inputSchema: {
      a: z.number().describe("First number"),
      b: z.number().describe("Second number"),
    },
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: String(a * b) }],
  }),
);

server.registerTool(
  "create_note",
  {
    title: "Create a note",
    description: "Save a short note in this server process's in-memory note list.",
    inputSchema: {
      title: z.string().min(1).max(120).describe("Short note title"),
      body: z.string().min(1).max(2000).describe("Note content"),
    },
  },
  async ({ title, body }) => {
    const note: Note = {
      id: nextNoteId++,
      title,
      body,
      createdAt: new Date().toISOString(),
    };
    notes.push(note);
    return {
      content: [{ type: "text", text: JSON.stringify(note, null, 2) }],
    };
  },
);

server.registerTool(
  "list_notes",
  {
    title: "List notes",
    description: "List notes created during the current server process.",
    inputSchema: {},
  },
  async () => ({
    content: [{
      type: "text",
      text: notes.length ? JSON.stringify(notes, null, 2) : "No notes have been created yet.",
    }],
  }),
);

server.registerTool(
  "get_current_time",
  {
    title: "Get current time",
    description: "Return the server's current date and time in ISO 8601 format.",
    inputSchema: {},
  },
  async () => ({
    content: [{ type: "text", text: new Date().toISOString() }],
  }),
);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // IMPORTANT: stdout is reserved for MCP JSON-RPC messages.
  // Write diagnostics to stderr only.
  console.error("Porosh Learning MCP Server is running over stdio.");
}

main().catch((error: unknown) => {
  console.error("MCP server failed to start:", error);
  process.exit(1);
});
