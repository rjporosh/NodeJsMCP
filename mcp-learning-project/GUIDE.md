# MCP Learning Project — macOS Apple Silicon (M4 Pro)

A hands-on project covering all three requested tasks:

1. Build your own MCP server.
2. Test it using MCP Inspector.
3. Build an AI Host (AI Agent + MCP Client) and connect it to your MCP server.

The project uses TypeScript, Node.js, the official Model Context Protocol TypeScript SDK, MCP Inspector, and an OpenAI-compatible chat-completions API.

> SDK note: this starter uses the `@modelcontextprotocol/sdk` v1 API because its server/client APIs are mature and straightforward for a learning exercise. The official TypeScript SDK repository now also documents the split-package v2 line (`@modelcontextprotocol/server` and `@modelcontextprotocol/client`). If your team specifically requires SDK v2, migrate the imports and transport setup using the official v2 migration guide.

---

## 0. What you are building

```text
                  ┌────────────────────────────┐
                  │       AI Host App          │
                  │                            │
User prompt ─────▶│  AI Agent (LLM reasoning)   │
                  │          │                 │
                  │     MCP Client              │
                  └──────────┬─────────────────┘
                             │ JSON-RPC over stdio
                             ▼
                  ┌────────────────────────────┐
                  │       MCP Server           │
                  │                            │
                  │  add                      │
                  │  multiply                 │
                  │  create_note              │
                  │  list_notes               │
                  │  get_current_time         │
                  └────────────────────────────┘

MCP Inspector can connect to the server separately
to discover and manually execute its tools.
```

### Important concepts

- **MCP Server:** exposes capabilities (tools in this project) through the Model Context Protocol.
- **MCP Client:** connects to an MCP server, discovers its tools, and invokes them.
- **AI Host:** the application that contains the AI Agent and MCP Client.
- **AI Agent:** sends the user's prompt to an LLM, decides whether a tool is needed, calls tools through the MCP Client, and gives the final answer.
- **MCP Inspector:** a developer UI for connecting to an MCP server, inspecting its capabilities, and manually testing tool calls.
- **stdio:** a local process transport. The host starts the server process and exchanges MCP messages through standard input/output.

The LLM does not directly connect to the MCP server. The host's MCP client performs the protocol communication and passes tool results back to the agent.

---

## 1. macOS M4 Pro prerequisites

The M4 Pro is Apple Silicon (ARM64). Node.js provides native macOS ARM64 builds, so you do not need Rosetta for this project.

Open **Terminal** (or the VS Code integrated terminal).

### 1.1 Check your Mac architecture

```bash
uname -m
```

Expected:

```text
arm64
```

### 1.2 Install or verify Homebrew

```bash
brew --version
```

If Homebrew is not installed, install it from:

https://brew.sh/

Then follow the installer instructions. On Apple Silicon, Homebrew normally lives under `/opt/homebrew`.

### 1.3 Install Node.js LTS

```bash
brew install node
```

Verify:

```bash
node --version
npm --version
```

Use a currently supported Node.js LTS release (Node.js 20 or newer is suitable for this starter). If Node is already installed, keep it if it is supported.

### 1.4 Install Git (optional but recommended)

```bash
git --version
```

If unavailable:

```bash
xcode-select --install
```

---

## 2. Open the project

Extract the ZIP file, then move into the project folder. Example:

```bash
cd ~/Downloads/mcp-learning-project
```

If you extracted it somewhere else, use that folder's actual path.

Open it in VS Code if installed:

```bash
code .
```

If the `code` command is unavailable, open VS Code manually and choose **File → Open Folder**.

---

## 3. Install dependencies

From the project root:

```bash
npm install
```

This installs:

- `@modelcontextprotocol/sdk` — MCP server and client APIs.
- `zod` — input validation for MCP tools.
- `tsx` — run TypeScript directly during development.
- `openai` — call an OpenAI-compatible chat-completions endpoint.
- `dotenv` — load local environment variables.
- `typescript` and Node.js type definitions — development/type checking.

Check the TypeScript project:

```bash
npm run typecheck
```

If this reports errors, read the exact error output before continuing; do not assume the project started successfully.

---

## 4. Task 1 — Build and run your MCP Server

The server implementation is:

```text
src/server/index.ts
```

It registers five tools:

| Tool | Purpose | Example input |
|---|---|---|
| `add` | Adds two numbers | `{"a":12,"b":8}` |
| `multiply` | Multiplies two numbers | `{"a":12,"b":8}` |
| `create_note` | Saves a note in memory | `{"title":"MCP","body":"My first note"}` |
| `list_notes` | Lists notes in this server process | `{}` |
| `get_current_time` | Returns server time in ISO format | `{}` |

### Run the server

```bash
npm run server
```

You should see a message similar to:

```text
Porosh Learning MCP Server is running over stdio.
```

The process waits for an MCP client. This is normal: an stdio MCP server is not a normal web server and does not need to show a web page.

Press `Ctrl + C` to stop it.

### Important stdout rule

MCP stdio uses stdout for JSON-RPC protocol messages. Do not add `console.log()` debugging statements to the server. Use `console.error()` for diagnostics. Otherwise, normal log text can corrupt the protocol stream.

---

## 5. Task 2 — Test the MCP Server with MCP Inspector

MCP Inspector is a developer tool that starts/connects to an MCP server and lets you inspect and manually call its tools.

From the project root, run:

```bash
npx @modelcontextprotocol/inspector npx tsx src/server/index.ts
```

The first run may download the Inspector package. Wait for the terminal to print its local Inspector URL. Open that URL in your browser.

### In the Inspector UI

1. Select the **STDIO** transport if the transport selector is shown.
2. Confirm the command is `npx`.
3. Confirm the arguments are `tsx` and `src/server/index.ts`.
4. Click **Connect**.
5. Open the **Tools** section.
6. Confirm these tools appear:
   - `add`
   - `multiply`
   - `create_note`
   - `list_notes`
   - `get_current_time`

### Test 1 — Add

Choose `add`, enter:

```json
{
  "a": 25,
  "b": 17
}
```

Run the tool. Expected result:

```text
42
```

### Test 2 — Multiply

Choose `multiply`, enter:

```json
{
  "a": 7,
  "b": 9
}
```

Expected result:

```text
63
```

### Test 3 — Create a note

Choose `create_note`, enter:

```json
{
  "title": "My first MCP note",
  "body": "I created and tested my own MCP server on macOS."
}
```

The response should contain a note ID, title, body, and creation timestamp.

### Test 4 — List notes

Choose `list_notes` and run it with an empty object:

```json
{}
```

You should see the note created in Test 3.

### Test 5 — Current time

Choose `get_current_time`, run it with `{}`, and check that the response is an ISO 8601 timestamp.

> The notes are stored in memory. They survive calls while the same server process is running, but disappear when the server process stops. This is intentional for the learning exercise.

### Inspector troubleshooting

- If the browser does not open automatically, copy the local URL printed in the terminal.
- If connection fails, verify the project path and the command/arguments.
- Do not run a second copy of the same server manually for this Inspector command; Inspector launches the server process itself.
- Stop Inspector with `Ctrl + C`.

At this point, Task 1 and Task 2 are complete when the server starts and all five tools can be called successfully in Inspector.

---

## 6. Task 3 — Configure the AI Host

The host code is:

```text
src/host/index.ts
src/host/agent.ts
```

The host does four things:

1. Starts your MCP server as a child process.
2. Connects to it through `StdioClientTransport`.
3. Discovers available tools with `client.listTools()`.
4. Sends the tools to the LLM. If the model requests a tool, the host calls it using `client.callTool()` and sends the result back to the model.

### 6.1 Create your environment file

```bash
cp .env.example .env
```

Open `.env` in VS Code:

```bash
code .env
```

Add a valid API key for an OpenAI-compatible provider:

```dotenv
OPENAI_API_KEY=your_real_api_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=
MAX_AGENT_TURNS=6
```

Do not commit `.env` or share your API key. The `.gitignore` already excludes it.

### 6.2 If you use a compatible local AI gateway

If your provider exposes an OpenAI-compatible `/v1` chat-completions API, configure its base URL and model.

For example, a local gateway might use:

```dotenv
OPENAI_API_KEY=your_gateway_key
OPENAI_BASE_URL=http://127.0.0.1:31415/v1
OPENAI_MODEL=your_supported_model_name
MAX_AGENT_TURNS=6
```

Use the exact model identifier and authentication key required by your gateway. A local gateway may still require a non-empty API key even if it does not bill usage. The endpoint must support `/chat/completions` and tool/function calling; an endpoint that only lists models is not sufficient.

If your local gateway returns `401`, fix its authentication before running the host. Do not paste API keys into chat or source files.

### 6.3 Run the AI Host

From the project root:

```bash
npm run host
```

If no prompt is supplied, the host uses this default task:

```text
Use the add tool to calculate 125 + 375, then explain the result.
```

Expected behaviour (the exact wording depends on your model):

```text
MCP Host connected to Porosh Learning MCP Server.

Connected MCP tools:
  • add
  • multiply
  • create_note
  • list_notes
  • get_current_time

[AI Agent → MCP] Calling add({"a":125,"b":375})
[MCP → AI Agent] 500

AI Agent:
125 + 375 = 500.
```

The model must actually request the `add` tool for the MCP call to happen. The host does not hard-code the answer.

### 6.4 Try your own prompts

```bash
npm run host -- "What is 144 multiplied by 12? Use the available tool."
```

```bash
npm run host -- "Create a note titled Learning MCP with body I built my first MCP host and server."
```

```bash
npm run host -- "List the notes available on the MCP server."
```

```bash
npm run host -- "Tell me the current server time using the available tool."
```

Each `npm run host` invocation starts a fresh server process. Therefore, in-memory notes created by one host invocation will not be available in the next invocation. To create and list a note in one invocation, ask the agent to do both:

```bash
npm run host -- "Create a note titled MCP Demo with body My server and AI host are connected. Then list all notes and summarize them."
```

---

## 7. Understand the complete request/response flow

Example: the user asks, "What is 125 + 375?"

1. The user sends the prompt to the Host.
2. The AI Agent sends the prompt and the discovered tool definitions to the LLM.
3. The LLM responds with a tool call for `add` and arguments `{ "a": 125, "b": 375 }`.
4. The AI Agent/Host receives the tool call.
5. The MCP Client calls `add` on the MCP Server over stdio.
6. The MCP Server validates the input and executes the handler.
7. The server returns `500` to the MCP Client.
8. The Host passes the tool result back to the LLM.
9. The LLM generates the final response.
10. The Host prints the final answer.

This is the key distinction: **MCP standardizes the connection between the host/client and tools. The LLM provides the reasoning.**

---

## 8. Useful commands

| Command | What it does |
|---|---|
| `npm install` | Installs project dependencies |
| `npm run typecheck` | Checks TypeScript types |
| `npm run server` | Starts the MCP server |
| `npm run inspect` | Opens MCP Inspector for this server |
| `npm run host` | Starts the AI Host and connects to the MCP server |
| `npm run host -- "your prompt"` | Runs the AI Host with a custom prompt |

Run these commands from the project root.

---

## 9. Common problems and fixes

### `command not found: node` or `npm`

Install Node.js using Homebrew:

```bash
brew install node
```

Close and reopen Terminal, then verify `node --version`.

### `Cannot find package` / module resolution error

Make sure you are in the project root and run:

```bash
npm install
```

### Inspector connects but no tools appear

- Confirm you used `npx tsx src/server/index.ts` as the command/arguments.
- Check terminal errors.
- Ensure the server is using stdout only for MCP protocol traffic.
- Disconnect and reconnect Inspector.

### `OPENAI_API_KEY is missing`

```bash
cp .env.example .env
```

Then edit `.env` and provide a valid key.

### `401 Unauthorized`

The API key is missing, invalid, or not accepted by the configured endpoint. Check `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and provider-specific authentication requirements.

### Model does not call tools

- Choose a model/provider that supports tool calling.
- Make the prompt explicit: "Use the add tool to calculate..."
- Check that the provider supports OpenAI-compatible `tools` and `tool_choice` fields.

### `Failed to connect` from the host

- Run the host from the project root.
- Confirm `npm install` completed.
- Confirm `npx tsx src/server/index.ts` can start.
- Check that the Node.js executable and npm are available in the terminal environment.

---

## 10. What to demonstrate to your reviewer

Use this checklist during your demo:

- [ ] Show `src/server/index.ts` and explain that it registers MCP tools.
- [ ] Run the server and explain stdio transport.
- [ ] Open MCP Inspector and connect to your server.
- [ ] Show the five discovered tools.
- [ ] Execute `add` and show the result `42` for `25 + 17`.
- [ ] Create a note and retrieve it with `list_notes`.
- [ ] Show `src/host/index.ts` and explain that it creates the MCP Client.
- [ ] Show `src/host/agent.ts` and explain the LLM tool-calling loop.
- [ ] Run the AI Host with a prompt that requires the `add` tool.
- [ ] Show the logs proving the AI Agent called the MCP tool and received the result.

A successful demo of all checklist items demonstrates all three requested tasks.

---

## 11. Further improvements (optional)

After the assignment works, you can extend it with:

- Persistent notes using SQLite.
- A `delete_note` tool.
- MCP resources and prompts.
- Streamable HTTP transport for remote clients.
- Multiple MCP servers connected to one host.
- Tool approval/confirmation before executing sensitive actions.
- Unit tests for the server's business logic.
- Structured logging to stderr.

Do not expose an unauthenticated MCP server publicly. For remote deployment, add authentication and follow the official MCP security guidance.

---

## Official references

- MCP documentation: https://modelcontextprotocol.io/
- Official TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk
- TypeScript SDK v1 documentation: https://ts.sdk.modelcontextprotocol.io/
- MCP Inspector: https://github.com/modelcontextprotocol/inspector
- Node.js downloads: https://nodejs.org/en/download
- Homebrew: https://brew.sh/

**Completion criteria:** the project is complete when `npm run typecheck` passes, Inspector can connect and execute the tools, and the AI Host can call at least one MCP tool and return the tool-backed result.
