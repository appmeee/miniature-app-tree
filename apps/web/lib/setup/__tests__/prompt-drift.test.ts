import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import {
  collectPromptMentions,
  findPromptDrift,
  parseComposeFile,
  parseEnvExampleNames,
  type RepositoryFacts,
} from "../prompt-drift";
import { repositoryRoot, setupPromptPath } from "../setup-prompt";

const readRepositoryFile = (relativePath: string) =>
  readFileSync(join(repositoryRoot, relativePath), "utf8");

const scriptNames = (relativePath: string): string[] => {
  const manifest: unknown = JSON.parse(readRepositoryFile(relativePath));
  if (typeof manifest !== "object" || manifest === null || !("scripts" in manifest)) {
    return [];
  }
  const { scripts } = manifest;
  return typeof scripts === "object" && scripts !== null ? Object.keys(scripts) : [];
};

const repositoryFacts = (): RepositoryFacts => {
  const compose = parseComposeFile(readRepositoryFile("docker-compose.local.yml"));
  return {
    pathExists: (relativePath) => existsSync(join(repositoryRoot, relativePath)),
    scripts: new Set([...scriptNames("package.json"), ...scriptNames("apps/web/package.json")]),
    services: compose.services,
    volumes: compose.volumes,
    projectName: compose.projectName,
    envNames: parseEnvExampleNames(readRepositoryFile(".env.example")),
  };
};

const prompt = readFileSync(setupPromptPath, "utf8");

describe("docs/setup-prompt.md against the repository", () => {
  it("names only paths, scripts, services, volumes and settings that exist", () => {
    expect(findPromptDrift(prompt, repositoryFacts())).toEqual([]);
  });

  it("checks the things a setup depends on, so the check cannot pass by finding nothing", () => {
    const mentions = collectPromptMentions(prompt);
    expect(mentions.paths).toEqual(
      expect.arrayContaining(["docker-compose.local.yml", ".env.example", "apps/web", "apps/web/.env"]),
    );
    expect(mentions.scripts).toEqual(expect.arrayContaining(["install", "db:generate", "db:push", "dev"]));
    expect(mentions.services).toEqual(
      expect.arrayContaining(["postgres", "synapse", "synapse-init", "synapse-db"]),
    );
    expect(mentions.volumes).toEqual(
      expect.arrayContaining(["postgres-data", "synapse-data", "synapse-db-data"]),
    );
    expect(mentions.envNames).toEqual(
      expect.arrayContaining([
        "NEXTAUTH_SECRET",
        "ENCRYPTION_KEY",
        "DATABASE_URL",
        "NEXTAUTH_URL",
        "NEXT_PUBLIC_MATRIX_HOMESERVER_URL",
        "NEXT_PUBLIC_MATRIX_SERVER_NAME",
        "GOOGLE_CLIENT_ID",
      ]),
    );
  });
});

describe("findPromptDrift", () => {
  const facts: RepositoryFacts = {
    pathExists: (relativePath) => ["docker-compose.local.yml", "apps/web"].includes(relativePath),
    scripts: new Set(["dev", "db:push"]),
    services: new Set(["postgres", "synapse"]),
    volumes: new Set(["postgres-data"]),
    projectName: "appmeee-selfhost",
    envNames: new Set(["DATABASE_URL"]),
  };

  const sample = [
    "Set `DATABASE_URL` and `REMOVED_SETTING` in `apps/web/.env`.",
    "",
    "```sh",
    "docker compose -f docker/docker-compose.yml --env-file apps/web/.env up -d",
    "docker compose -f docker-compose.local.yml logs synapse bridge-whatsapp | tail",
    "docker compose -f docker-compose.local.yml exec postgres pg_isready -U appmeee",
    "cd apps/web && pnpm db:push && pnpm db:migrate",
    "pnpm install",
    "cd ../..",
    "```",
    "",
    "The `synapse-init` service writes `/data/homeserver.yaml` into the `synapse-data` volume.",
    "The `postgres`, `synapse` and `matrix-old` services run, and so do the containers (`postgres` and `old-db`).",
    "The data lives in `appmeee-selfhost_postgres-data` and `appmeee-old_postgres-data`.",
    "Open http://localhost:3000/api/monitoring/health with `curl`.",
  ].join("\n");

  it("reports every missing path, script, service, volume and setting", () => {
    expect(findPromptDrift(sample, facts)).toEqual([
      "path docker/docker-compose.yml does not exist",
      "script db:migrate is not in any package.json",
      "compose service bridge-whatsapp is not in docker-compose.local.yml",
      "compose service synapse-init is not in docker-compose.local.yml",
      "compose service matrix-old is not in docker-compose.local.yml",
      "compose service old-db is not in docker-compose.local.yml",
      "volume synapse-data is not in docker-compose.local.yml",
      "volume appmeee-old_postgres-data does not belong to project appmeee-selfhost",
      "setting REMOVED_SETTING is not in .env.example",
    ]);
  });

  it("accepts the settings file that setup creates", () => {
    expect(collectPromptMentions(sample).paths).toContain("apps/web/.env");
    expect(findPromptDrift(sample, facts).some((problem) => problem.includes("apps/web/.env"))).toBe(
      false,
    );
  });

  it("ignores words that are not commands, URLs and paths outside the repository", () => {
    const mentions = collectPromptMentions(sample);
    expect(mentions.paths).not.toContain("/data/homeserver.yaml");
    expect(mentions.paths).not.toContain("../..");
    expect(mentions.services).not.toContain("tail");
    expect(mentions.services).not.toContain("pg_isready");
    expect(mentions.scripts).not.toContain("--version");
  });
});

describe("parseComposeFile", () => {
  it("reads the project name, services and volumes", () => {
    const compose = parseComposeFile(
      [
        "name: example-project",
        "",
        "services:",
        "  web:",
        "    image: example",
        "    volumes:",
        "      - web-data:/data",
        "  worker:",
        "    image: example",
        "",
        "volumes:",
        "  web-data:",
      ].join("\n"),
    );
    expect(compose.projectName).toBe("example-project");
    expect([...compose.services]).toEqual(["web", "worker"]);
    expect([...compose.volumes]).toEqual(["web-data"]);
  });
});

describe("parseEnvExampleNames", () => {
  it("reads settings and commented-out example settings, not other comments", () => {
    const names = parseEnvExampleNames(
      [
        "# openssl rand -base64 32",
        "NEXTAUTH_SECRET=",
        "# Put the APPMEEE_DB_PASSWORD value in place of PASSWORD",
        "DATABASE_URL=postgresql://appmeee:PASSWORD@127.0.0.1:5433/appmeee",
        "# ALLOWED_PRIVATE_HOSTS=localhost:18789",
      ].join("\n"),
    );
    expect([...names]).toEqual(["NEXTAUTH_SECRET", "DATABASE_URL", "ALLOWED_PRIVATE_HOSTS"]);
  });
});

describe("the prompt's safety rules", () => {
  it("tells the assistant to stop and show the person before each stage that changes their system", () => {
    expect(prompt).toContain(
      "Stop and show the person what you are about to do before each stage that changes their system: installing software, anything that needs administrator rights (sudo, the hosts file, certificates), starting containers, opening ports.",
    );
  });

  it("never runs destructive commands unless asked", () => {
    expect(prompt).toContain("Never run a destructive command unless the person asks for it by name.");
  });

  it("keeps secrets out of the chat", () => {
    expect(prompt).toContain("Never print a secret in the chat.");
    expect(prompt).toContain(
      "Never ask the person to paste a password, key or client secret into the conversation",
    );
    expect(prompt).toContain("Send nothing about this computer anywhere.");
  });

  it("says where message text goes and claims nothing about it staying on the computer", () => {
    expect(prompt).toContain(
      "Be honest about where message text goes: AI features send message text, such as an email's subject and body, to an AI provider.",
    );
    expect(prompt).not.toMatch(/stays? with you|never leaves|entirely on/i);
  });

  it("ends with paid setup through the contact page and names no price", () => {
    const lastLine = prompt.trim().split("\n").at(-1) ?? "";
    expect(lastLine).toContain("If this does not work on your machine, paid setup is available");
    expect(lastLine).toContain("https://www.appmeee.com/contact");
    expect(prompt).not.toMatch(/[$€£]\s?\d|\bprice\b|\bpricing\b|\bper month\b/i);
  });
});
