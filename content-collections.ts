import { defineCollection, defineConfig } from "@content-collections/core";
import { z } from "zod";

// ============================================
// HEALTH EDUCATION COLLECTIONS
// ============================================

// 1. Health articles for patient education
const healthArticles = defineCollection({
  name: "health_articles",
  directory: "content/articles",
  include: "**/*.md",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum([
      "vaccination",
      "nutrition",
      "development",
      "safety",
      "common_illnesses",
      "mental_health",
      "growth"
    ]),
    ageGroup: z.enum(["infant", "toddler", "preschool", "school_age", "adolescent"]).optional(),
    tags: z.array(z.string()),
    author: z.string(),
    date: z.coerce.date(),
    featured: z.boolean().default(false),
    readingTime: z.number().optional(),
    imageCover: z.string().optional(),
    content: z.string()
  }),
  transform: async doc => {
    const slug = doc.title
      .toLowerCase()
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    const wordsPerMinute = 200;
    const wordCount = doc.content.split(/\s+/).length;
    const readingTime = Math.ceil(wordCount / wordsPerMinute);

    return {
      ...doc,
      slug,
      readingTime
    };
  }
});

// 2. Vaccination guides and schedules
const vaccinationGuides = defineCollection({
  name: "vaccination_guides",
  directory: "content/vaccinations",
  include: "**/*.md",
  schema: z.object({
    vaccineName: z.string(),
    disease: z.string(),
    doses: z.number(),
    recommendedAge: z.array(z.string()),
    boosterNeeded: z.boolean(),
    sideEffects: z.array(z.string()),
    contraindications: z.array(z.string()),
    effectiveness: z.string(),
    image: z.string().optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.vaccineName.toLowerCase().replace(/[^\w-]+/g, "-"),
      summary: doc.content.slice(0, 200)
    };
  }
});

// 3. Growth chart data and guidelines
const growthGuides = defineCollection({
  name: "growth_guides",
  directory: "content/growth",
  include: "**/*.md",
  schema: z.object({
    title: z.string(),
    ageRange: z.object({
      min: z.number(),
      max: z.number(),
      unit: z.enum(["months", "years"])
    }),
    gender: z.enum(["male", "female", "both"]),
    metrics: z.array(z.enum(["weight", "height", "head_circumference", "bmi"])),
    percentiles: z.array(z.number()).optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.title.toLowerCase().replace(/[^\w-]+/g, "-")
    };
  }
});

// 4. Developmental milestones guides
const developmentMilestones = defineCollection({
  name: "development_milestones",
  directory: "content/development",
  include: "**/*.md",
  schema: z.object({
    ageMonths: z.number(),
    category: z.enum(["motor", "language", "social", "cognitive"]),
    milestone: z.string(),
    warningSigns: z.array(z.string()).optional(),
    activities: z.array(z.string()).optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      id: `${doc.category}_${doc.ageMonths}mo`
    };
  }
});

// 5. Nutrition guides by age
const nutritionGuides = defineCollection({
  name: "nutrition_guides",
  directory: "content/nutrition",
  include: "**/*.md",
  schema: z.object({
    title: z.string(),
    ageGroup: z.string(),
    mealPlans: z.array(
      z.object({
        meal: z.string(),
        options: z.array(z.string())
      })
    ),
    foodsToIntroduce: z.array(z.string()),
    foodsToAvoid: z.array(z.string()),
    portionSizes: z.record(z.string(), z.string()),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.title.toLowerCase().replace(/[^\w-]+/g, "-")
    };
  }
});

// 6. Common illness guides for parents
const illnessGuides = defineCollection({
  name: "illness_guides",
  directory: "content/illnesses",
  include: "**/*.md",
  schema: z.object({
    condition: z.string(),
    symptoms: z.array(z.string()),
    homeCare: z.array(z.string()),
    whenToSeeDoctor: z.array(z.string()),
    prevention: z.array(z.string()),
    isContagious: z.boolean(),
    incubationPeriod: z.string().optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.condition.toLowerCase().replace(/[^\w-]+/g, "-")
    };
  }
});

// 7. FAQ collections for common questions
const faqs = defineCollection({
  name: "faqs",
  directory: "content/faqs",
  include: "**/*.md",
  schema: z.object({
    question: z.string(),
    category: z.enum(["vaccination", "feeding", "sleep", "development", "safety", "general"]),
    tags: z.array(z.string()).optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.question.toLowerCase().replace(/[^\w-]+/g, "-"),
      excerpt: doc.content.slice(0, 150)
    };
  }
});

// ============================================
// CONFERENCE COLLECTIONS
// ============================================

// 8. Speakers collection
const speakers = defineCollection({
  name: "speakers",
  directory: "content/speakers",
  include: "**/*.md",
  schema: z.object({
    name: z.string(),
    title: z.string(),
    specialty: z.string(),
    restaurant: z.string(),
    location: z.string(),
    headshot: z.string(),
    awards: z.array(z.string()).optional(),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.name
        .toLowerCase()
        .replace(/[^\w-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
    };
  }
});

// 9. Talks collection
const talks = defineCollection({
  name: "talks",
  directory: "content/talks",
  include: "**/*.md",
  schema: z.object({
    title: z.string(),
    speaker: z.string(),
    duration: z.string(),
    image: z.string(),
    topics: z.array(z.string()),
    content: z.string()
  }),
  transform: async doc => {
    return {
      ...doc,
      slug: doc.title
        .toLowerCase()
        .replace(/[^\w-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
    };
  }
});

// ============================================
// EXPORT CONFIG WITH ALL 9 COLLECTIONS
// ============================================
export default defineConfig({
  content: [
    healthArticles,
    vaccinationGuides,
    growthGuides,
    developmentMilestones,
    nutritionGuides,
    illnessGuides,
    faqs,
    speakers,
    talks
  ]
});
