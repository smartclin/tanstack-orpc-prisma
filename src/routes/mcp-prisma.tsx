import { createFileRoute } from "@tanstack/react-router";

import { handleMcpRequest } from "@/mcp/mcp-handler";
import { prismaMcpServer } from "@/mcp/mcp-prisma";

export const Route = createFileRoute("/mcp-prisma")({
  server: {
    handlers: {
      POST: async ({ request }) => handleMcpRequest(request, prismaMcpServer),
      GET: async () => {
        return new Response(
          JSON.stringify({
            name: "Prisma Schema DevTools MCP Server",
            version: "1.0.0",
            capabilities: [
              "analyzeSchema",
              "querySchema",
              "generateMigration",
              "validateSchema",
              "prisma-schema-resource",
              "schema-analysis-resource"
            ],
            endpoints: {
              prismaSchema: "/mcp-prisma",
              documentation: "/docs/mcp-prisma"
            }
          }),
          {
            headers: { "Content-Type": "application/json" }
          }
        );
      }
    }
  }
});

// UI Component for MCP Prisma DevTools (optional web interface)
export function MCPPrismaDevTools() {
  return (
    <div className='p-8'>
      <h1 className='mb-6 font-bold text-3xl'>Prisma Schema MCP DevTools</h1>

      <div className='grid gap-6 md:grid-cols-2'>
        <div className='rounded-lg border p-6'>
          <h2 className='mb-4 font-semibold text-xl'>Available Tools</h2>
          <ul className='space-y-2'>
            <li>🔍 analyzeSchema - Analyze schema patterns</li>
            <li>🔎 querySchema - Search schema content</li>
            <li>🚀 generateMigration - Create migration plans</li>
            <li>✅ validateSchema - Check best practices</li>
          </ul>
        </div>

        <div className='rounded-lg border p-6'>
          <h2 className='mb-4 font-semibold text-xl'>Resources</h2>
          <ul className='space-y-2'>
            <li>📄 prisma://schema - Live schema resource</li>
            <li>📊 prisma://analysis - Schema analysis metrics</li>
          </ul>
        </div>
      </div>

      <div className='mt-8 rounded-lg border p-6'>
        <h2 className='mb-4 font-semibold text-xl'>Quick Test</h2>
        <button
          className='rounded bg-stone-800 px-4 py-2 text-white hover:bg-stone-700'
          onClick={async () => {
            const response = await fetch("/mcp-prisma", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                jsonrpc: "2.0",
                method: "tools/call",
                params: {
                  name: "validateSchema",
                  arguments: { strict: true }
                },
                id: 1
              })
            });
            const result = await response.json();
            console.log("Validation result:", result);
          }}
          type='button'
        >
          Test Schema Validation
        </button>
      </div>
    </div>
  );
}
