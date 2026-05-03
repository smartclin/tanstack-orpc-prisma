> ## Documentation Index
> Fetch the complete documentation index at: https://docs.powersync.com/llms.txt
> Use this file to discover all available pages before exploring further.

# Local Development

> Set up PowerSync locally for development using Docker and the CLI.

The easiest way to run PowerSync locally is with the [PowerSync CLI](/tools/cli), which scaffolds and manages a Docker Compose stack for you.

See the [Setup Guide](/intro/setup-guide) for step-by-step CLI instructions: `powersync init self-hosted` + `powersync docker configure` + `powersync docker start`.

If you'd prefer to write your own Docker Compose setup, here's a minimal example.

## Docker Compose Example

Create a working directory with three files:

```
powersync/
  docker-compose.yaml
  service.yaml
  sync-config.yaml
```

### `docker-compose.yaml`

This example uses Postgres as the source database and MongoDB as bucket storage. Postgres is also supported as bucket storage — see [Self-Hosted Instance Configuration](/configuration/powersync-service/self-hosted-instances) for details.

```yaml theme={null}
services:
  powersync:
    restart: unless-stopped
    depends_on:
      mongo-rs-init:
        condition: service_completed_successfully
      postgres:
        condition: service_healthy
    image: journeyapps/powersync-service:latest
    command: ["start", "-r", "unified"]
    volumes:
      - ./service.yaml:/config/service.yaml
      - ./sync-config.yaml:/config/sync-config.yaml
    environment:
      POWERSYNC_CONFIG_PATH: /config/service.yaml
    ports:
      - 8080:8080

  # Source database (Postgres with logical replication enabled)
  postgres:
    image: postgres:latest
    restart: always
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_DB=postgres
      - POSTGRES_PASSWORD=postgres
      - PGPORT=5432
    volumes:
      - pg_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    command: ["postgres", "-c", "wal_level=logical"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  # MongoDB used internally for bucket storage
  mongo:
    image: mongo:7.0
    command: --replSet rs0 --bind_ip_all --quiet
    restart: unless-stopped
    ports:
      - 27017:27017
    volumes:
      - mongo_storage:/data/db

  # Initializes the MongoDB replica set. This service will not usually be actively running
  mongo-rs-init:
    image: mongo:7.0
    depends_on:
      - mongo
    restart: on-failure
    entrypoint:
      - bash
      - -c
      - 'mongosh --host mongo:27017 --eval ''try{rs.status().ok && quit(0)} catch {} rs.initiate({_id: "rs0", version: 1, members: [{ _id: 0, host : "mongo:27017" }]})'''

volumes:
  mongo_storage:
  pg_data:
```

### `service.yaml`

The main PowerSync Service configuration. See [Self-Hosted Instance Configuration](/configuration/powersync-service/self-hosted-instances) for the full reference.

```yaml theme={null}
# Source database connection
replication:
  connections:
    - type: postgresql
      uri: postgresql://postgres:postgres@postgres:5432/postgres
      sslmode: disable  # verify-full, verify-ca, or disable

# Bucket storage (MongoDB shown; Postgres is also supported)
storage:
  type: mongodb
  uri: mongodb://mongo:27017/powersync_storage

# The port which the PowerSync API server will listen on
port: 8080

# Points to the sync config file
sync_config:
  path: sync-config.yaml

# Settings for client authentication
client_auth:
  # Enable this if using Supabase Auth
  supabase: false
  # Or enter a static collection of public keys for JWT verification, and generate a development token using the CLI (`powersync generate token`)
  # jwks:
  #   keys:
  #     - kty: 'RSA'
  #       n: '[rsa-modulus]'
  #       e: '[rsa-exponent]'
  #       alg: 'RS256'
  #       kid: '[key-id]'

  # JWKS audience
  # audience: ['powersync-dev', 'powersync', 'http://localhost:8080']
```

### `sync-config.yaml`

Defines what data syncs to clients. See [Sync Streams](/sync/streams/overview) for full syntax.

```yaml theme={null}
config:
  edition: 3

streams:
  global:
    # Streams without parameters sync the same data to all users
    auto_subscribe: true
    queries:
      - SELECT * FROM todos
      - SELECT * FROM lists
```

### Start the stack

```bash theme={null}
docker compose up
```

## Resources

* [PowerSync CLI](https://github.com/powersync-ja/powersync-cli) — open source CLI; use it to scaffold and run a Docker-based local stack
* [self-host-demo](https://github.com/powersync-ja/self-host-demo) — complete working examples with Docker Compose
* [Self-Hosted Instance Configuration](/configuration/powersync-service/self-hosted-instances) — full `service.yaml` reference
* [Sync Streams](/sync/streams/overview) — sync config syntax
* [Generate a Development Token](/intro/setup-guide#5-generate-a-development-token) — for testing without a full auth setup

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.powersync.com/llms.txt
> Use this file to discover all available pages before exploring further.

# Self-Hosting

> Get started self-hosting the PowerSync Service with Docker, including local dev setup via the PowerSync CLI.

The [PowerSync Service](https://github.com/powersync-ja/powersync-service) can be self-hosted using Docker. It is published to Docker Hub as [journeyapps/powersync-service](https://hub.docker.com/r/journeyapps/powersync-service).

<Note>
  * Note that the [PowerSync Dashboard](https://dashboard.powersync.com/) is currently not available when self-hosting PowerSync.
  * Please reach out on our [Discord](https://discord.gg/powersync) if you have any questions not yet covered in these docs.
</Note>

<Card title="Subscribe to monthly product update emails" icon="envelope" href="https://forms.powersync.com/subscribe" horizontal />

## Overview Video

This video provides a quick introduction to the PowerSync Open Edition:

<iframe width="100%" height="420" src="https://www.youtube.com/embed/KtExRZqi5Tg?rel=0" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen />

## Demo Project

The quickest way to get a feel for the system is to run our example project on your development machine using Docker Compose. You can find it here:

<Card title="GitHub - powersync-ja/self-host-demo" icon="github" href="https://github.com/powersync-ja/self-host-demo" horizontal />

## Local Development

To run PowerSync locally, see [Local Development](/tools/local-development). The easiest path is the [PowerSync CLI](/tools/cli), which sets up a Docker Compose stack for you.

## Full Installation

* See our [Setup Guide](/intro/setup-guide) section for instructions setting up the PowerSync Service and integrating PowerSync into your app project.
* For in-depth instance configuration details, see [Configuration Details → PowerSync Service Setup → Self-Hosted Instance Configuration](/configuration/powersync-service/self-hosted-instances)
* For advanced/production topics, see the [Maintenance & Ops → Self-Hosting](/maintenance-ops/self-hosting/overview) section.

## Deployment Platform Guides

Guides for deploying self-hosted PowerSync on common platforms:

<CardGroup cols="2">
  <Card title="Coolify" href="/maintenance-ops/self-hosting/coolify">
    Coolify is an open-source & self-hostable alternative to Heroku / Netlify / Vercel / etc.
  </Card>

  <Card title="Railway" href="/maintenance-ops/self-hosting/railway">
    Railway is a managed cloud platform (PaaS) for deploying and scaling applications, services, and databases via containers.
  </Card>

  <Card title="AWS ECS" href="/maintenance-ops/self-hosting/aws-ecs">
    Amazon Elastic Container Service (ECS) is a fully managed container orchestration service.
  </Card>
</CardGroup>

## Enterprise Self-Hosted Edition

Self-hosting of PowerSync is also available in an *Enterprise Self-Hosted Edition* with dedicated support plans, advanced functionality and custom pricing. See the *Self-Host PowerSync* section on our [Pricing](https://www.powersync.com/pricing) page for more details.

To get started on the Enterprise Self-Hosted Edition please [contact us](mailto:support@powersync.com).
