import { exec } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const execAsync = promisify(exec);

// Schema storage and caching
let cachedSchema: string | null = null;
let schemaWatchers: ((schema: string) => void)[] = [];

// Schema file path
const SCHEMA_PATH = path.join(process.cwd(), "prisma", "schema.prisma");

// Load schema with caching
export function getPrismaSchema(): string {
  if (!cachedSchema && fs.existsSync(SCHEMA_PATH)) {
    cachedSchema = fs.readFileSync(SCHEMA_PATH, "utf-8");
  }
  return cachedSchema || "";
}

// Watch schema changes
export function watchSchema(callback: (schema: string) => void) {
  schemaWatchers.push(callback);
  callback(getPrismaSchema());

  // Setup file watcher
  const watcher = fs.watch(SCHEMA_PATH, eventType => {
    if (eventType === "change") {
      const newSchema = fs.readFileSync(SCHEMA_PATH, "utf-8");
      cachedSchema = newSchema;
      schemaWatchers.forEach(watcher => {
        watcher(newSchema);
      });
    }
  });

  return () => {
    schemaWatchers = schemaWatchers.filter(w => w !== callback);
    watcher.close();
  };
}

// Analyze schema for medical data patterns
export function analyzeMedicalSchema(schema: string) {
  const analysis = {
    patientModels: [] as string[],
    medicalFields: [] as string[],
    relationships: [] as string[],
    indexes: [] as string[],
    sensitiveFields: [] as string[],
    recommendations: [] as string[]
  };

  // Find patient-related models
  const patientPatterns = /model\s+(\w*[Pp]atient\w*)\s*{/g;
  let match = patientPatterns.exec(schema);
  while (match !== null) {
    analysis.patientModels.push(match[1]);
    match = patientPatterns.exec(schema);
  }

  // Find medical-specific fields
  const medicalFields = [
    "bloodType",
    "allergies",
    "conditions",
    "medications",
    "diagnosis",
    "prescription",
    "symptom",
    "vaccination"
  ];

  medicalFields.forEach(field => {
    if (schema.includes(field)) {
      analysis.medicalFields.push(field);
    }
  });

  // Check for proper indexes on patient lookups
  const hasMedicalIdIndex = schema.includes("@@index([medicalId])");
  const hasPatientIdIndex = schema.includes("@@index([patientId])");

  if (!hasMedicalIdIndex) {
    analysis.recommendations.push("Add index on medicalId for faster patient lookups");
  }
  if (!hasPatientIdIndex) {
    analysis.recommendations.push("Add index on patientId in related tables");
  }

  // Identify sensitive fields that need encryption
  const sensitivePatterns = ["parentName", "parentPhone", "parentEmail", "ssn", "address", "phone"];

  sensitivePatterns.forEach(pattern => {
    if (schema.includes(pattern)) {
      analysis.sensitiveFields.push(pattern);
      analysis.recommendations.push(`Consider encrypting ${pattern} field for HIPAA compliance`);
    }
  });

  return analysis;
}

// Generate migration plan
export async function generateMigrationPlan(_changes: string): Promise<string> {
  const timestamp = Date.now();
  const migrationName = `mcp_${timestamp}`;

  try {
    // Create migration
    await execAsync(`npx prisma migrate dev --name ${migrationName} --create-only`);

    // Read migration SQL
    const migrationPath = path.join(process.cwd(), "prisma", "migrations", migrationName, "migration.sql");

    const sql = fs.readFileSync(migrationPath, "utf-8");

    return JSON.stringify(
      {
        migrationName,
        sql,
        timestamp,
        recommendation: "Review the SQL before applying with --name flag"
      },
      null,
      2
    );
  } catch (error) {
    throw new Error(`Failed to generate migration: ${error}`);
  }
}

// Create Prisma MCP Server
export const prismaMcpServer = new McpServer({
  name: "prisma-schema-devtools",
  version: "1.0.0",
  description: "MCP server for Prisma schema management and analysis"
});

// Register schema analysis tool
prismaMcpServer.registerTool(
  "analyzeSchema",
  {
    title: "Analyze Prisma Schema",
    description: "Analyze the Prisma schema for medical data patterns and optimization opportunities",
    inputSchema: {
      detailed: z.boolean().optional().describe("Provide detailed analysis including field-level info")
    }
  },
  async ({ detailed }) => {
    const schema = getPrismaSchema();
    const analysis = analyzeMedicalSchema(schema);

    let response = "# Prisma Schema Analysis\n\n";
    response += `## Patient Models Found\n${analysis.patientModels.map(m => `- ${m}`).join("\n")}\n\n`;
    response += `## Medical Fields Detected\n${analysis.medicalFields.map(f => `- ${f}`).join("\n")}\n\n`;

    if (detailed) {
      response += `## Relationships\n${analysis.relationships.map(r => `- ${r}`).join("\n")}\n\n`;
      response += `## Indexes\n${analysis.indexes.map(i => `- ${i}`).join("\n")}\n\n`;
    }

    response += `## Sensitive Fields (HIPAA Review Required)\n${analysis.sensitiveFields.map(f => `- ⚠️ ${f}`).join("\n")}\n\n`;
    response += `## Recommendations\n${analysis.recommendations.map(r => `- 💡 ${r}`).join("\n")}`;

    return {
      content: [{ type: "text", text: response }]
    };
  }
);

// Register schema query tool
prismaMcpServer.registerTool(
  "querySchema",
  {
    title: "Query Prisma Schema",
    description: "Search and query the Prisma schema for specific models, fields, or patterns",
    inputSchema: {
      modelName: z.string().optional().describe("Specific model to query"),
      fieldType: z.string().optional().describe("Filter by field type (String, Int, DateTime, etc.)"),
      searchPattern: z.string().optional().describe("Regex pattern to search in schema")
    }
  },
  async ({ modelName, fieldType, searchPattern }) => {
    const schema = getPrismaSchema();
    let result = "";

    if (modelName) {
      // Extract specific model
      const modelRegex = new RegExp(`model\\s+${modelName}\\s*{([^}]*)}`, "i");
      const match = schema.match(modelRegex);

      if (match) {
        result = `## Model: ${modelName}\n\`\`\`prisma\nmodel ${modelName} {\n${match[1]}}\n\`\`\``;

        // Count fields by type
        const fieldCount: Record<string, number> = {};
        const fields = match[1].split("\n");
        fields.forEach(line => {
          const typeMatch = line.match(/:\s*(\w+)/);
          if (typeMatch) {
            fieldCount[typeMatch[1]] = (fieldCount[typeMatch[1]] || 0) + 1;
          }
        });

        result += "\n\n### Field Statistics\n";
        Object.entries(fieldCount).forEach(([type, count]) => {
          result += `- ${type}: ${count} fields\n`;
        });
      } else {
        result = `Model "${modelName}" not found in schema.`;
      }
    } else if (fieldType) {
      // Search by field type
      const lines = schema.split("\n");
      const matches = lines.filter(line => line.includes(`: ${fieldType}`) && !line.includes("@@"));

      result = `## Fields with type "${fieldType}"\n\n`;
      matches.forEach(match => {
        result += `- ${match.trim()}\n`;
      });
      result += `\nTotal: ${matches.length} fields`;
    } else if (searchPattern) {
      // Search with regex
      const regex = new RegExp(searchPattern, "gi");
      const matches = schema.match(regex);

      result = `## Search results for pattern: "${searchPattern}"\n\n`;
      if (matches) {
        result += `Found ${matches.length} matches:\n\`\`\`\n${matches.join("\n")}\n\`\`\``;
      } else {
        result += "No matches found.";
      }
    } else {
      // Return schema summary
      const models = schema.match(/model\s+(\w+)\s*{/g) || [];
      const enums = schema.match(/enum\s+(\w+)\s*{/g) || [];

      result = "# Schema Summary\n\n";
      result += `## Models (${models.length})\n`;
      models.forEach(model => {
        const modelName = model.match(/model\s+(\w+)/)?.[1];
        result += `- ${modelName}\n`;
      });

      result += `\n## Enums (${enums.length})\n`;
      enums.forEach(enumDef => {
        const enumName = enumDef.match(/enum\s+(\w+)/)?.[1];
        result += `- ${enumName}\n`;
      });
    }

    return {
      content: [{ type: "text", text: result }]
    };
  }
);

// Register migration generator tool
prismaMcpServer.registerTool(
  "generateMigration",
  {
    title: "Generate Migration Plan",
    description: "Generate a migration plan based on schema changes",
    inputSchema: {
      changeDescription: z.string().describe("Description of schema changes needed"),
      autoApply: z.boolean().optional().describe("Automatically apply migration after generation")
    }
  },
  async ({ changeDescription, autoApply }) => {
    const currentSchema = getPrismaSchema();

    if (!currentSchema) {
      throw new Error("Could not read current Prisma schema");
    }

    // Analyze requested changes
    const changeAnalysis = {
      description: changeDescription,
      affectedModels: [] as string[],
      risk: "low" as "low" | "medium" | "high"
    };

    // Simple risk assessment
    if (changeDescription.includes("delete") || changeDescription.includes("remove")) {
      changeAnalysis.risk = "high";
    } else if (changeDescription.includes("modify") || changeDescription.includes("change")) {
      changeAnalysis.risk = "medium";
    }

    const migrationPlan = await generateMigrationPlan(changeDescription);
    const planData = JSON.parse(migrationPlan);

    if (autoApply) {
      await execAsync(`npx prisma migrate dev --name ${planData.migrationName}`);
    }

    let response = "# Migration Plan\n\n";
    response += `## Change Request\n${changeDescription}\n\n`;
    response += `## Risk Assessment: ${changeAnalysis.risk.toUpperCase()}\n\n`;
    response += `## Generated Migration\n\`\`\`sql\n${planData.sql}\n\`\`\`\n\n`;

    if (changeAnalysis.risk === "high") {
      response += "⚠️ **High Risk Migration** - Please review carefully and ensure you have a backup.\n";
    }

    response += "\n### To apply this migration:\n";
    response += "```bash\nnpx prisma migrate dev\n```";

    return {
      content: [{ type: "text", text: response }]
    };
  }
);

// Register schema validation tool
prismaMcpServer.registerTool(
  "validateSchema",
  {
    title: "Validate Prisma Schema",
    description: "Validate the Prisma schema for best practices and potential issues",
    inputSchema: {
      strict: z.boolean().optional().describe("Enable strict validation mode")
    }
  },
  async ({ strict }) => {
    const schema = getPrismaSchema();
    const issues: string[] = [];
    const warnings: string[] = [];

    // Check for missing relations
    const relationFields = schema.match(/@relation\([^)]+\)/g) || [];
    const hasIncompleteRelations = relationFields.some(rel => !rel.includes("references:"));
    if (hasIncompleteRelations) {
      warnings.push("Some relations are missing explicit references");
    }

    // Check for missing indexes on foreign keys
    const foreignKeys = schema.match(/fields:\s*\[(\w+)\]/g) || [];
    foreignKeys.forEach(fk => {
      const field = fk.match(/\[(\w+)\]/)?.[1];
      if (field && !schema.includes(`@@index([${field}])`)) {
        issues.push(`Missing index on foreign key field: ${field}`);
      }
    });

    // Check for medical data validation
    const hasMedicalValidation = schema.includes("@db.") || schema.includes("@default");
    if (!hasMedicalValidation && strict) {
      warnings.push("Consider adding validation constraints for medical data fields");
    }

    // Check for proper defaults on timestamp fields
    const createdAtFields = schema.match(/createdAt\s+DateTime\s+@default\([^)]+\)/g);
    const updatedAtFields = schema.match(/updatedAt\s+DateTime\s+@updatedAt/g);

    if (!createdAtFields) {
      warnings.push("Models missing createdAt timestamp with default");
    }
    if (!updatedAtFields) {
      warnings.push("Models missing updatedAt timestamp");
    }

    let response = "# Schema Validation Report\n\n";

    if (issues.length === 0 && warnings.length === 0) {
      response += "✅ Schema validation passed with no issues!\n\n";
    }

    if (issues.length > 0) {
      response += `## ❌ Issues (${issues.length})\n`;
      issues.forEach(issue => {
        response += `- ${issue}\n`;
      });
      response += "\n";
    }

    if (warnings.length > 0) {
      response += `## ⚠️ Warnings (${warnings.length})\n`;
      warnings.forEach(warning => {
        response += `- ${warning}\n`;
      });
      response += "\n";
    }

    response += "## Schema Statistics\n";
    response += `- Total lines: ${schema.split("\n").length}\n`;
    response += `- Models: ${(schema.match(/model\s+\w+\s*{/g) || []).length}\n`;
    response += `- Enums: ${(schema.match(/enum\s+\w+\s*{/g) || []).length}\n`;
    response += `- Relations: ${relationFields.length}\n`;

    return {
      content: [{ type: "text", text: response }]
    };
  }
);

// Register resource for schema streaming
prismaMcpServer.registerResource(
  "prisma-schema",
  "prisma://schema",
  {
    title: "Prisma Schema Resource",
    description: "Live Prisma schema with change notifications",
    mimeType: "text/x-prisma"
  },
  async uri => {
    const schema = getPrismaSchema();

    return {
      contents: [
        {
          uri: uri.href,
          text: schema,
          mimeType: "text/x-prisma"
        }
      ]
    };
  }
);

// Register resource for schema analysis
prismaMcpServer.registerResource(
  "schema-analysis",
  "prisma://analysis",
  {
    title: "Schema Analysis Resource",
    description: "Real-time schema analysis metrics",
    mimeType: "application/json"
  },
  async uri => {
    const schema = getPrismaSchema();
    const analysis = analyzeMedicalSchema(schema);

    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(analysis, null, 2),
          mimeType: "application/json"
        }
      ]
    };
  }
);
