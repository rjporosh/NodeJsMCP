import OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

type McpTool = {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
};

function getTextFromMcpResult(result: unknown): string {
  const value = result as {
    content?: Array<{ type?: string; text?: string }>;
    isError?: boolean;
  };

  const textParts = (value.content ?? [])
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text as string);

  const combined = textParts.join("\n") || JSON.stringify(result);
  return value.isError ? `MCP tool reported an error: ${combined}` : combined;
}

export async function runAgent(client: Client, userPrompt: string): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your_api_key_here") {
    throw new Error("OPENAI_API_KEY is missing. Copy .env.example to .env and add your provider API key.");
  }

  const openai = new OpenAI({
    apiKey,
    ...(process.env.OPENAI_BASE_URL?.trim()
      ? { baseURL: process.env.OPENAI_BASE_URL.trim() }
      : {}),
  });

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const maxTurns = Math.max(1, Number.parseInt(process.env.MAX_AGENT_TURNS || "6", 10) || 6);

  const { tools: mcpTools } = await client.listTools();
  if (mcpTools.length === 0) {
    throw new Error("The connected MCP server did not expose any tools.");
  }

  const tools: ChatCompletionTool[] = mcpTools.map((tool: McpTool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description || `Call the MCP tool named ${tool.name}.`,
      parameters: tool.inputSchema as ChatCompletionTool["function"]["parameters"],
    },
  }));

  console.log("\nConnected MCP tools:");
  for (const tool of mcpTools) console.log(`  • ${tool.name}`);

  const messages: ChatCompletionMessageParam[] = [
    {
      role: "system",
      content:
        "You are a helpful AI assistant. You can use the connected MCP tools when useful. " +
        "Do not claim a tool succeeded unless its result confirms success. Be concise and explain tool results clearly.",
    },
    { role: "user", content: userPrompt },
  ];

  for (let turn = 0; turn < maxTurns; turn++) {
    const completion = await openai.chat.completions.create({
      model,
      messages,
      tools,
      tool_choice: "auto",
    });

    const assistantMessage = completion.choices[0]?.message;
    if (!assistantMessage) throw new Error("The AI provider returned an empty response.");

    messages.push(assistantMessage);

    const toolCalls = assistantMessage.tool_calls ?? [];
    if (toolCalls.length === 0) {
      console.log("\nAI Agent:\n" + (assistantMessage.content || "(No text response)"));
      return;
    }

    for (const toolCall of toolCalls) {
      if (toolCall.type !== "function") continue;

      let args: Record<string, unknown>;
      try {
        args = JSON.parse(toolCall.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        const errorText = "The model supplied invalid JSON arguments.";
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: errorText,
        });
        continue;
      }

      console.log(`\n[AI Agent → MCP] Calling ${toolCall.function.name}(${JSON.stringify(args)})`);

      try {
        const result = await client.callTool({
          name: toolCall.function.name,
          arguments: args,
        });
        const resultText = getTextFromMcpResult(result);
        console.log(`[MCP → AI Agent] ${resultText}`);
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: resultText,
        });
      } catch (error) {
        const errorText = error instanceof Error ? error.message : String(error);
        console.error(`[MCP tool error] ${errorText}`);
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: `Tool call failed: ${errorText}`,
        });
      }
    }
  }

  console.log("\nThe agent reached MAX_AGENT_TURNS before producing a final answer.");
}
