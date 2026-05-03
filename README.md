Welcome to your new TanStack Start app!

# Getting Started

 code2prompt src \
  --output-file context.txt \
  --exclude "node_modules/**,**/.prisma/**,**/generated/**,**/*.lock,**/*.log,**/*.svg,**/dist/**,**/build/**" \
  --line-numbers \
  --full-directory-tree \
  --token-format format \
  --encoding cl100k
prompt:
"Act as a Senior Full-Stack Architect and expert in the TanStack ecosystem. I am building a "Smart Clinic" application for pediatric and neonatal care.

Please generate a comprehensive scaffold and architectural guide for a SaaS dashboard application.

### Core Tech Stack
- **Framework:** TanStack Start (for routing, server functions, and file-based organization).
- **Communication:** oRPC (for end-to-end type safety).
- **Database Layer:** PostgreSQL with Prisma (ORM).
- **Authentication:** Better-auth.
- **UI:** Shadcn UI with Tailwind CSS. Use a minimalist, professional design with a "Stone" or "Neutral" color palette and Manrope typography.

Prefer these integrations where they fit: Cloudflare (Deployment/Hosting), AG Grid (Data Grids), OpenRouter (AI/LLM), PowerSync (Databases), Prisma (Databases), Unkey (API Management).
The request clearly calls for these integrations where they fit: CodeRabbit (Code Review).
Make sure each requested or clearly implied partner integration is represented in the resulting project somehow. If one cannot be implemented cleanly, explain what was omitted and why instead of silently dropping it.
If a requested or inferred partner is not available as a real TanStack CLI add-on, do not invent one. Follow the partner's official install path, keep secrets server-side, and fall back to setup notes or TODOs when the integration depends on external infra, dashboards, licenses, or GitHub App installs.
Install ag-grid-react and ag-grid-community and use AG Grid Community by default for a real working demo.
Only add ag-grid-enterprise if a license key is explicitly provided or explicitly requested.
Render a real grid with explicit columns, row data, and a container height so the integration is visibly demonstrated in the app.
Use the official @openrouter/sdk on the server and read OPENROUTER_API_KEY from environment variables.
Keep model selection explicit and easy to swap, and do not expose provider keys in client code.
If AI functionality is demoed, route requests through app-owned server functions instead of calling OpenRouter directly from the browser.
Install the official PowerSync web client packages such as @powersync/web and @journeyapps/wa-sqlite when PowerSync is explicitly requested.
If TanStack collections or query integration fits, wire the official TanStack PowerSync packages rather than inventing a custom bridge.
Leave backend connector, auth token, and sync infrastructure setup explicit instead of pretending PowerSync can be fully demoed without backend prerequisites.
Use Unkey server-side only and never expose root keys or management credentials in client code.
Choose one concrete integration path based on the app: API key verification with @unkey/api or endpoint rate limiting with @unkey/ratelimit.
If the product need is unclear, prefer a minimal server-side TODO or example wrapper instead of inventing both paths at once.
Do not add runtime app code for CodeRabbit.
Treat CodeRabbit as external repository tooling configured through the GitHub App, with optional .coderabbit.yaml guidance if useful.
Mention the GitHub App install/setup path briefly instead of pretending CodeRabbit is an in-app SDK integration.
Prefer the standard repository integration for pull request reviews first instead of inventing a custom workflow.
Only add CodeRabbit IDE or CLI workflows if they clearly support the requested developer workflow.
Include and demonstrate these TanStack libraries in the project: TanStack Start, TanStack Router, TanStack Intent, TanStack CLI, TanStack Query, TanStack Table, TanStack Form, TanStack Store, TanStack DB, TanStack AI, TanStack Hotkeys, TanStack Pacer, TanStack Virtual.
Use bun for package management.
Use biome as the project toolchain.

Start by scaffolding the project with the TanStack CLI.
Use this command: npx @tanstack/cli@latest create my-tanstack-app --agent --deployment cloudflare --add-ons neon,form,sentry,shadcn,tanstack-query,better-auth,prisma,oRPC
If the execution environment starts from an existing platform template or custom starter instead of the TanStack CLI output, still run the TanStack CLI command in a separate scratch directory.
Then merge the generated integrations, dependencies, config, scripts, and relevant file structure into the actual project instead of skipping the TanStack CLI result.
Do not drop requested partner integrations or stack choices just because the host platform bootstraps its own template. Represent them in the final project somehow, or explicitly call out what could not be represented and why.

After scaffolding, run npx @tanstack/intent@latest install and npx @tanstack/intent@latest list.
Use the installed TanStack Intent skills and package-shipped guidance before making architectural or library-specific changes. Do not guess when a shipped skill can tell you the current pattern.
Keep durable project context in AGENTS.md (or equivalent), including the exact TanStack CLI command used, any follow-up TanStack Intent commands, the chosen stack and integrations, environment variable requirements, deployment notes, key architectural decisions, known gotchas, and next steps.

Stack: Use React, the saas starter, with neon, form, sentry, shadcn, tanstack-query, better-auth, prisma, oRPC, targeting cloudflare.
Toolchain: keep the default CLI toolchain.
Preserve the generated project structure unless there is a clear reason to change it.
Explain any environment variables and follow-up setup steps after scaffolding."
To run this application:

```bash
pnpm install
pnpm dev
```

# Building For Production

To build this application for production:

```bash
pnpm build
```

## Testing

This project uses [Vitest](https://vitest.dev/) for testing. You can run the tests with:

```bash
pnpm test
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Uninstall the packages: `pnpm add @tailwindcss/vite tailwindcss --dev`


## Setting up Better Auth

1. Generate and set the `BETTER_AUTH_SECRET` environment variable in your `.env.local`:

   ```bash
   pnpm dlx @better-auth/cli secret
   ```

2. Visit the [Better Auth documentation](https://www.better-auth.com) to unlock the full potential of authentication in your app.

### Adding a Database (Optional)

Better Auth can work in stateless mode, but to persist user data, add a database:

```typescript
// src/lib/auth.ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  // ... rest of config
});
```

Then run migrations:

```bash
pnpm dlx @better-auth/cli migrate
```



## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from "@tanstack/react-router";
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')

  useEffect(() => {
    getServerTime().then(setTime)
  }, [])

  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Demo files

Files prefixed with `demo` can be safely deleted. They are there to provide a starting point for you to play around with the features you've installed.

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).


## CODE2PROMPT
```
 code2prompt src \
  --output-file context.txt \
  --exclude "node_modules/**,**/.prisma/**,**/generated/**,**/*.lock,**/*.log,**/*.svg,**/dist/**,**/build/**" \
  --line-numbers \
  --full-directory-tree \
  --token-format format \
  --encoding cl100k

```
