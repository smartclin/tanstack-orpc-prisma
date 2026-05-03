import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { prismaMcpServer } from "./mcp-prisma.js";

const transport = new StdioServerTransport();

try {
  await prismaMcpServer.connect(transport);
  console.error("Prisma MCP Server started successfully on stdio");
} catch (error) {
  console.error("Failed to start Prisma MCP Server:", error);
  process.exit(1);
}
