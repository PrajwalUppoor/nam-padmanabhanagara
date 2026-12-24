#!/usr/bin/env node
/**
 * MCP stdio server — attach to Cursor / Claude Desktop / any MCP host.
 * Tools are the same set used by the CLI and OpenAI-compatible loop.
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { TOOL_DEFINITIONS, callTool } from "../tools/handlers.js";
import { findRepoRoot } from "../lib/repo.js";

const repoRoot = findRepoRoot();

const server = new Server(
  { name: "gta-padmanabhanagar-agent", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const name = req.params.name;
  const args = (req.params.arguments || {}) as Record<string, unknown>;
  const result = await callTool(name, args, { repoRoot });
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
    isError: !result.ok,
  };
});

const transport = new StdioServerTransport();
await server.connect(transport);
