import { callTool, openaiTools, anthropicTools, TOOL_DEFINITIONS } from "../tools/handlers.js";
import { findRepoRoot } from "../lib/repo.js";

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  tool_call_id?: string;
};

export type ProviderEvent =
  | { type: "text"; text: string }
  | { type: "tool_call"; id: string; name: string; arguments: Record<string, unknown> }
  | { type: "done"; finishReason?: string };

export interface LlmProvider {
  id: string;
  /** Stream or yield assistant events including tool calls */
  complete(messages: ChatMessage[]): AsyncGenerator<ProviderEvent>;
}

export type ImproveOptions = {
  goal: string;
  recipeId?: string;
  provider: LlmProvider;
  maxSteps?: number;
  repoRoot?: string;
  onEvent?: (e: { step: number; kind: string; detail: unknown }) => void;
};

/**
 * Tool-calling improvement loop — works with any provider that emits tool_call events.
 */
export class AgentEngine {
  constructor(public repoRoot = findRepoRoot()) {}

  async improve(opts: ImproveOptions): Promise<{
    ok: boolean;
    steps: number;
    transcript: ChatMessage[];
    lastText: string;
  }> {
    const maxSteps = opts.maxSteps ?? 12;
    const pack = await callTool(
      "build_improve_prompt",
      { goal: opts.goal, recipeId: opts.recipeId },
      { repoRoot: this.repoRoot }
    );
    if (!pack.ok || !pack.data) {
      throw new Error(pack.error || "Failed to build prompt");
    }
    const { system, user } = pack.data as { system: string; user: string };

    const transcript: ChatMessage[] = [
      { role: "system", content: system },
      { role: "user", content: user },
    ];

    let lastText = "";
    let steps = 0;

    for (let step = 0; step < maxSteps; step++) {
      steps = step + 1;
      const pendingTools: { id: string; name: string; arguments: Record<string, unknown> }[] = [];
      let assistantText = "";

      for await (const ev of opts.provider.complete(transcript)) {
        if (ev.type === "text") {
          assistantText += ev.text;
          opts.onEvent?.({ step, kind: "text", detail: ev.text });
        } else if (ev.type === "tool_call") {
          pendingTools.push({ id: ev.id, name: ev.name, arguments: ev.arguments });
          opts.onEvent?.({ step, kind: "tool_call", detail: ev });
        }
      }

      if (assistantText) {
        lastText = assistantText;
        transcript.push({ role: "assistant", content: assistantText });
      }

      if (!pendingTools.length) {
        opts.onEvent?.({ step, kind: "done", detail: { lastText } });
        break;
      }

      // Ensure assistant message exists for tool-call protocols
      if (!assistantText) {
        transcript.push({
          role: "assistant",
          content: pendingTools.map((t) => `call:${t.name}`).join(", "),
        });
      }

      for (const t of pendingTools) {
        const result = await callTool(t.name, t.arguments, { repoRoot: this.repoRoot });
        opts.onEvent?.({ step, kind: "tool_result", detail: { name: t.name, result } });
        transcript.push({
          role: "tool",
          name: t.name,
          tool_call_id: t.id,
          content: JSON.stringify(result).slice(0, 80_000),
        });
      }
    }

    return { ok: true, steps, transcript, lastText };
  }
}

export { callTool, openaiTools, anthropicTools, TOOL_DEFINITIONS };
