// server/routes/ai.router.ts

import { openai } from "@ai-sdk/openai";
import { experimental_generateSpeech as generateSpeech, experimental_transcribe as transcribe } from "ai";
import { z } from "zod";

import { env } from "@/lib/env";

import { authProcedure, pub } from "../init";

// Storage service implementation options
class StorageService {
  async getFile(slug: string): Promise<Buffer> {
    // Option 1: Local file system
    if (env.STORAGE_TYPE === "local") {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const filePath = path.join(process.cwd(), "uploads", slug);
      return await fs.readFile(filePath);
    }

    // Option 2: S3-compatible storage
    if (env.STORAGE_TYPE === "s3") {
      const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3").catch(() => {
        throw new Error("S3 client not installed. Please run 'npm install @aws-sdk/client-s3'");
      });
      const s3 = new S3Client({
        region: env.S3_REGION ?? "us-east-1",
        endpoint: env.S3_ENDPOINT ?? undefined,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID ?? "",
          secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? ""
        }
      });

      const response = await s3.send(
        new GetObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: slug
        })
      );

      const chunks: Uint8Array[] = [];
      for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }

    // Option 3: URL fetch (if slug is a URL)
    if (slug.startsWith("http")) {
      const response = await fetch(slug);
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    }

    throw new Error(`Storage type "${env.STORAGE_TYPE}" not supported`);
  }

  async uploadFile(buffer: Buffer, filename: string): Promise<string> {
    if (env.STORAGE_TYPE === "local") {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const uploadDir = path.join(process.cwd(), "uploads");
      await fs.mkdir(uploadDir, { recursive: true });
      const filePath = path.join(uploadDir, filename);
      await fs.writeFile(filePath, buffer);
      return filename;
    }

    if (env.STORAGE_TYPE === "s3") {
      const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3").catch(() => {
        throw new Error("S3 client not installed. Please run 'npm install @aws-sdk/client-s3'");
      });
      const s3 = new S3Client({
        region: env.S3_REGION ?? "us-east-1",
        endpoint: env.S3_ENDPOINT ?? undefined,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID ?? "",
          secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? ""
        }
      });

      await s3.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: filename,
          Body: buffer
        })
      );
      return filename;
    }

    throw new Error(`Upload for storage type "${env.STORAGE_TYPE}" not supported`);
  }
}

const storage = new StorageService();

async function fetchAudioFromStorage(slug?: string): Promise<Buffer> {
  if (!slug) throw new Error("Invalid file slug");
  return await storage.getFile(slug);
}

export const aiRouter = {
  transcribe: authProcedure
    .route({
      method: "POST",
      path: "/ai/transcribe",
      summary: "Transcribe audio recording",
      tags: ["AI", "Transcription"]
    })
    .input(
      z.object({
        audio: z.string().optional().describe("Base64 encoded audio"),
        fileId: z.string().optional().describe("File ID from database"),
        patientId: z.string().optional().describe("Patient ID to associate the transcription"),
        language: z.string().optional().default("en").describe("Language code for transcription")
      })
    )
    .output(
      z.object({
        text: z.string(),
        confidence: z.number().optional(),
        duration: z.number().optional(),
        language: z.string().optional()
      })
    )
    .handler(async ({ input, context }) => {
      // Validate authentication
      if (!context.user) {
        throw new Error("UNAUTHORIZED");
      }

      // Get audio blob from storage
      let audioBuffer: Buffer;

      if (input.fileId) {
        const file = await context.db.file.findUnique({
          where: { id: input.fileId }
        });

        if (!file) {
          throw new Error("File not found");
        }

        audioBuffer = await fetchAudioFromStorage(file.slug);
      } else if (input.audio) {
        audioBuffer = Buffer.from(input.audio, "base64");
      } else {
        throw new Error("No audio provided. Either audio base64 or fileId is required.");
      }

      // Use OpenAI Whisper for transcription
      // Note: experimental_transcribe is deprecated, use transcribe instead
      const transcription = await transcribe({
        model: openai.transcription("whisper-1"),
        audio: audioBuffer
      });

      // Store transcript in medical record if patientId provided
      if (input.patientId) {
        await context.db.medicalRecords.create({
          data: {
            patientId: input.patientId,
            clinicId: context.clinic?.id ?? "",
            appointmentId: "", // Link to appointment if available
            clinicalNotes: {
              transcription: transcription.text,
              timestamp: new Date(),
              type: "AUDIO_NOTE"
            },
            createdAt: new Date()
          }
        });

        // Log the transcription event
        await context.db.auditLog.create({
          data: {
            clinicId: context.clinic?.id ?? "",
            userId: context.user.id,
            action: "TRANSCRIPTION_CREATED",
            model: "medical_records",
            recordId: input.patientId,
            details: JSON.stringify({
              textLength: transcription.text.length
            }),
            level: "INFO"
          }
        });
      }

      return {
        text: transcription.text,
        language: input.language
      };
    }),

  tts: authProcedure
    .route({
      method: "POST",
      path: "/ai/tts",
      summary: "Convert text to speech",
      tags: ["AI", "TTS"]
    })
    .input(
      z.object({
        text: z.string().min(1).max(4096).describe("Text to convert to speech"),
        voice: z.enum(["nova", "alloy", "echo", "fable", "onyx", "shimmer"]).default("nova"),
        model: z.enum(["tts-1", "tts-1-hd"]).default("tts-1"),
        format: z.enum(["mp3", "opus", "aac", "flac"]).default("mp3"),
        speed: z.number().min(0.25).max(4.0).default(1.0).optional(),
        patientId: z.string().optional(),
        includeStorage: z.boolean().optional().default(false).describe("Save audio to storage")
      })
    )
    .output(
      z.object({
        audio: z.string(), // base64
        contentType: z.string(),
        fileId: z.string().optional(), // If saved to storage
        duration: z.number().optional()
      })
    )
    .handler(async ({ input, context }) => {
      if (!context.user) {
        throw new Error("UNAUTHORIZED");
      }

      const { text, voice, model, format, speed, patientId, includeStorage } = input;

      // Generate speech with OpenAI TTS
      // Note: experimental_generateSpeech is deprecated, use generateSpeech instead
      const speech = await generateSpeech({
        model: openai.speech(model),
        text: text,
        voice: voice,
        speed: speed
      });

      // Convert to base64
      const audioBase64 = speech.audio.base64;
      const audioBuffer = Buffer.from(speech.audio.uint8Array);

      let fileId: string | undefined;

      // Optionally save to storage
      if (includeStorage) {
        const filename = `tts_${Date.now()}_${voice}.${format}`;
        const slug = await storage.uploadFile(audioBuffer, filename);

        const file = await context.db.file.create({
          data: {
            slug: slug,
            filename: filename,
            mimeType: `audio/${format}`,
            size: audioBuffer.length,
            clinicId: context.clinic?.id ?? "",
            userId: context.user.id,
            metadata: {
              type: "TTS_AUDIO",
              voice: voice,
              model: model,
              originalText: text.substring(0, 200) // Store preview
            }
          }
        });
        fileId = file.id;
      }

      // Log TTS usage for accessibility metrics
      if (patientId) {
        await context.db.auditLog.create({
          data: {
            clinicId: context.clinic?.id ?? "",
            userId: context.user.id,
            action: "TTS_GENERATED",
            model: "medical_records",
            recordId: patientId,
            details: JSON.stringify({
              voice,
              model,
              textLength: text.length,
              format,
              speed,
              saved: includeStorage
            }),
            level: "INFO"
          }
        });
      }

      return {
        audio: audioBase64,
        contentType: `audio/${format}`,
        fileId: fileId
      };
    })
};

// Optional: Public procedure for demo/limited usage
export const publicAiRouter = {
  ttsDemo: pub
    .route({
      method: "POST",
      path: "/ai/tts-demo",
      summary: "Convert text to speech (limited usage for demo)",
      tags: ["AI", "TTS", "Demo"]
    })
    .input(
      z.object({
        text: z.string().max(500).describe("Text to convert (max 500 chars)"),
        voice: z.enum(["nova", "alloy", "echo"]).default("nova")
      })
    )
    .output(
      z.object({
        audio: z.string(),
        contentType: z.string()
      })
    )
    .handler(async ({ input }) => {
      // Rate limiting would be implemented here
      const speech = await generateSpeech({
        model: openai.speech("tts-1"),
        text: input.text,
        voice: input.voice
      });

      return {
        audio: speech.audio.base64,
        contentType: "audio/mp3"
      };
    })
};
