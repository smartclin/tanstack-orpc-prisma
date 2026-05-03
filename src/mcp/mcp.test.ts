import { describe, expect, it } from "vitest";
import { analyzeMedicalSchema } from "../mcp/mcp-prisma";

describe("Prisma MCP Server", () => {
  it("should identify patient models in schema", () => {
    const schema = `
      model Patient {
        id String @id
      }
    `;
    const analysis = analyzeMedicalSchema(schema);
    expect(analysis.patientModels).toContain("Patient");
  });

  it("should identify sensitive fields", () => {
    const schema = `
      model Patient {
        id String @id
        ssn String
        parentName String
      }
    `;
    const analysis = analyzeMedicalSchema(schema);
    expect(analysis.sensitiveFields).toContain("ssn");
    expect(analysis.sensitiveFields).toContain("parentName");
  });
});
