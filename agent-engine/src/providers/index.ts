import type { ChatMessage, LlmProvider, ProviderEvent } from "../engine/AgentEngine.js";
import { openaiTools } from "../tools/handlers.js";

/**
 * OpenAI-compatible Chat Completions (OpenAI, Groq, Together, Ollama /v1, Azure, etc.)
 * Env: OPENAI_API_KEY, OPENAI_BASE_URL (optional), OPENAI_MODEL (optional)
 */
export function createOpenAICompatibleProvider(opts?: {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}): LlmProvider {
  const apiKey = opts?.apiKey || process.env.OPENAI_API_KEY || process.env.LLM_API_KEY || "";
  const baseUrl = (opts?.baseUrl || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = opts?.model || process.env.OPENAI_MODEL || process.env.LLM_MODEL || "gpt-4.1-mini";

  return {
    id: `openai-compatible:${model}`,
    async *complete(messages: ChatMessage[]): AsyncGenerator<ProviderEvent> {
      if (!apiKey && !baseUrl.includes("localhost") && !baseUrl.includes("127.0.0.1")) {
        throw new Error("Set OPENAI_API_KEY (or LLM_API_KEY) for OpenAI-compatible provider");
      }

      const body = {
        model,
        messages: messages.map((m) => {
          if (m.role === "tool") {
            return {
              role: "tool",
              tool_call_id: m.tool_call_id || m.name || "tool",
              content: m.content,
            };
          }
          return { role: m.role, content: m.content };
        }),
        tools: openaiTools(),
        tool_choice: "auto",
      };

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`LLM HTTP ${res.status}: ${err.slice(0, 500)}`);
      }
      const json: any = await res.json();
      const msg = json.choices?.[0]?.message;
      if (!msg) {
        yield { type: "done", finishReason: "empty" };
        return;
      }
      if (msg.content) yield { type: "text", text: msg.content };
      const toolCalls = msg.tool_calls || [];
      for (const tc of toolCalls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.function?.arguments || "{}");
        } catch {
          args = {};
        }
        yield {
          type: "tool_call",
          id: tc.id || `call_${Math.random().toString(36).slice(2)}`,
          name: tc.function?.name || "unknown",
          arguments: args,
        };
      }
      yield { type: "done", finishReason: json.choices?.[0]?.finish_reason };
    },
  };
}

/**
 * Manual / dry-run provider: prints the prompt pack and exits without calling an LLM.
 * Useful when you paste into Cursor chat or Claude Desktop.
 */
export function createManualProvider(): LlmProvider {
  return {
    id: "manual",
    async *complete(messages: ChatMessage[]): AsyncGenerator<ProviderEvent> {
      const text = [
        "=== MANUAL MODE — paste this into any agent ===\n",
        ...messages.map((m) => `\n## ${m.role}\n${m.content}`),
        "\n\nNext: use MCP tools from gta-agent-mcp, or ask Cursor with the gta-pnagar-improve skill.",
      ].join("\n");
      yield { type: "text", text };
      yield { type: "done", finishReason: "manual" };
    },
  };
}

/**
 * Optional Cursor SDK provider (peer dependency @cursor/sdk).
 * Env: CURSOR_API_KEY
 */
export async function createCursorProvider(opts?: {
  apiKey?: string;
  model?: string;
  cwd?: string;
}): Promise<LlmProvider> {
  const apiKey = opts?.apiKey || process.env.CURSOR_API_KEY || "";
  if (!apiKey) throw new Error("CURSOR_API_KEY required for Cursor provider");
  let Agent: any;
  try {
    ({ Agent } = await import("@cursor/sdk"));
  } catch {
    throw new Error("Install optional peer @cursor/sdk to use the Cursor provider");
  }
  const model = opts?.model || process.env.CURSOR_MODEL || "composer-2.5";
  const cwd = opts?.cwd || process.cwd();

  return {
    id: `cursor:${model}`,
    async *complete(messages: ChatMessage[]): AsyncGenerator<ProviderEvent> {
      const prompt = messages.map((m) => `[${m.role}]\n${m.content}`).join("\n\n");
      // Cursor agents have their own tools; we pass our catalog context in the prompt.
      const result = await Agent.prompt(
        `${prompt}\n\nUse the repo tools/knowledge for GTA Padmanabhanagar. Prefer map3d/src edits.`,
        {
          apiKey,
          model: { id: model },
          local: { cwd },
        }
      );
      yield { type: "text", text: String(result?.result ?? result?.status ?? JSON.stringify(result)) };
      yield { type: "done", finishReason: "cursor" };
    },
  };
}
