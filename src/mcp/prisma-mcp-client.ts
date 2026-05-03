import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";

import { prismaMcpServer } from "./mcp-prisma";

class InMemoryTransport implements Transport {
  private messageQueue: JSONRPCMessage[] = [];
  private other?: InMemoryTransport;
  private isStarted = false;

  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;

  static createLinkedPair(): [InMemoryTransport, InMemoryTransport] {
    const client = new InMemoryTransport();
    const server = new InMemoryTransport();
    client.other = server;
    server.other = client;
    return [client, server];
  }

  async start(): Promise<void> {
    this.isStarted = true;
    // Process any messages that were queued before start
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      if (message && this.onmessage) {
        this.onmessage(message);
      }
    }
  }

  async close(): Promise<void> {
    this.messageQueue = [];
    this.onclose?.();
  }

  async send(message: JSONRPCMessage): Promise<void> {
    if (!this.other) throw new Error("Transport not connected");

    // Push to the target's queue
    this.other.receive(message);
  }

  // Internal method to handle incoming messages
  private receive(message: JSONRPCMessage) {
    if (this.isStarted && this.onmessage) {
      setImmediate(() => this.onmessage?.(message));
    } else {
      this.messageQueue.push(message);
    }
  }
}

export class PrismaMCPClient {
  private client: Client;
  private transport?: InMemoryTransport;

  constructor() {
    this.client = new Client({
      name: "prisma-mcp-client",
      version: "1.0.0"
    });
  }

  async connect() {
    if (this.transport) return; // Already connected

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    this.transport = clientTransport;

    // Connect both ends
    await this.client.connect(clientTransport);
    await prismaMcpServer.connect(serverTransport);
  }

  // ... (Keep your tool methods here)

  async disconnect() {
    await this.client.close();
    this.transport = undefined;
  }
}

// Improved Singleton with Connection Safety
let mcpClient: PrismaMCPClient | null = null;

export async function getPrismaMCPClient() {
  if (!mcpClient) {
    mcpClient = new PrismaMCPClient();
  }

  await mcpClient.connect();
  return mcpClient;
}
