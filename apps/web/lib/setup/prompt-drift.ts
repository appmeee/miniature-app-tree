export interface RepositoryFacts {
  pathExists: (relativePath: string) => boolean;
  scripts: ReadonlySet<string>;
  services: ReadonlySet<string>;
  volumes: ReadonlySet<string>;
  projectName: string;
  envNames: ReadonlySet<string>;
}

export interface ComposeFile {
  projectName: string;
  services: ReadonlySet<string>;
  volumes: ReadonlySet<string>;
}

interface ProjectVolume {
  token: string;
  project: string;
  volume: string;
}

export interface PromptMentions {
  paths: string[];
  scripts: string[];
  services: string[];
  volumes: string[];
  projectVolumes: ProjectVolume[];
  envNames: string[];
}

export const pathsCreatedBySetup: readonly string[] = ["apps/web/.env"];

const pnpmBuiltins: readonly string[] = ["install", "exec"];

const fileExtensions: readonly string[] = [
  "example",
  "js",
  "json",
  "md",
  "mjs",
  "prisma",
  "py",
  "sh",
  "ts",
  "tsx",
  "yaml",
  "yml",
];

const composeOptionsWithValue: readonly string[] = [
  "-f",
  "--file",
  "--env-file",
  "-p",
  "--project-name",
  "--profile",
];

const composeSubcommandsNamingServices: readonly string[] = [
  "build",
  "create",
  "kill",
  "logs",
  "ps",
  "pull",
  "restart",
  "rm",
  "start",
  "stop",
  "up",
];

const composeSubcommandsNamingOneService: readonly string[] = ["exec", "run"];

const shellSeparators: readonly string[] = ["|", "||", "&&", ";"];

const repositoryPathPattern = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.()[\]-]+)*\/?$/;
const envNamePattern = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g;
const projectVolumePattern = /^([a-z0-9]+(?:-[a-z0-9]+)+)_([a-z0-9][a-z0-9-]*)$/;
const backtickedNameList = "`[a-z][\\w-]*`(?:(?:, | and |, and )`[a-z][\\w-]*`)*";
const proseServicePattern = new RegExp(
  `(${backtickedNameList}) (?:services?|containers?)\\b|(?:services?|containers?) \\((${backtickedNameList})\\)`,
  "g",
);
const proseVolumePattern = /`([a-z][\w-]*)` volume\b/g;

function codeFragments(prompt: string): string[] {
  const fragments: string[] = [];
  let insideFence = false;
  for (const line of prompt.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      insideFence = !insideFence;
      continue;
    }
    if (insideFence) {
      fragments.push(line);
      continue;
    }
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      fragments.push(match[1]);
    }
  }
  return fragments;
}

function tokensOf(fragment: string): string[] {
  return fragment.split(/\s+/).filter((token) => token.length > 0);
}

function isRepositoryPath(token: string): boolean {
  if (!repositoryPathPattern.test(token) || !/[A-Za-z]/.test(token)) {
    return false;
  }
  if (token.includes("/")) {
    return true;
  }
  const extension = token.split(".").at(-1) ?? "";
  return token.includes(".") && fileExtensions.includes(extension);
}

function composeServicesIn(tokens: string[]): string[] {
  const services: string[] = [];
  for (let start = 0; start < tokens.length - 1; start += 1) {
    if (tokens[start] !== "docker" || tokens[start + 1] !== "compose") {
      continue;
    }
    let subcommand: string | null = null;
    for (let index = start + 2; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (shellSeparators.includes(token)) {
        break;
      }
      if (token.startsWith("-")) {
        if (subcommand === null && composeOptionsWithValue.includes(token)) {
          index += 1;
        }
        continue;
      }
      if (subcommand === null) {
        subcommand = token;
        continue;
      }
      if (composeSubcommandsNamingOneService.includes(subcommand)) {
        services.push(token);
        break;
      }
      if (composeSubcommandsNamingServices.includes(subcommand) && !/^\d+$/.test(token)) {
        services.push(token);
      }
    }
  }
  return services;
}

function scriptsIn(tokens: string[]): string[] {
  const scripts: string[] = [];
  tokens.forEach((token, index) => {
    const next = tokens[index + 1];
    if (token === "pnpm" && next !== undefined && !next.startsWith("-")) {
      scripts.push(next);
    }
  });
  return scripts;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export function collectPromptMentions(prompt: string): PromptMentions {
  const fragmentTokens = codeFragments(prompt).map(tokensOf);
  const allTokens = fragmentTokens.flat();

  const projectVolumes = allTokens.flatMap((token): ProjectVolume[] => {
    const match = projectVolumePattern.exec(token);
    return match ? [{ token, project: match[1], volume: match[2] }] : [];
  });
  const proseVolumes = [...prompt.matchAll(proseVolumePattern)].map((match) => match[1]);

  return {
    paths: unique(allTokens.filter(isRepositoryPath).map((token) => token.replace(/\/$/, ""))),
    scripts: unique(fragmentTokens.flatMap(scriptsIn)),
    services: unique([
      ...fragmentTokens.flatMap(composeServicesIn),
      ...[...prompt.matchAll(proseServicePattern)].flatMap((match) =>
        [...(match[1] ?? match[2] ?? "").matchAll(/`([^`]+)`/g)].map((name) => name[1]),
      ),
    ]),
    volumes: unique([...proseVolumes, ...projectVolumes.map(({ volume }) => volume)]),
    projectVolumes,
    envNames: unique([...prompt.matchAll(envNamePattern)].map((match) => match[0])),
  };
}

export function findPromptDrift(prompt: string, facts: RepositoryFacts): string[] {
  const mentions = collectPromptMentions(prompt);
  return [
    ...mentions.paths
      .filter((path) => !pathsCreatedBySetup.includes(path) && !facts.pathExists(path))
      .map((path) => `path ${path} does not exist`),
    ...mentions.scripts
      .filter((script) => !pnpmBuiltins.includes(script) && !facts.scripts.has(script))
      .map((script) => `script ${script} is not in any package.json`),
    ...mentions.services
      .filter((service) => !facts.services.has(service))
      .map((service) => `compose service ${service} is not in docker-compose.local.yml`),
    ...mentions.volumes
      .filter((volume) => !facts.volumes.has(volume))
      .map((volume) => `volume ${volume} is not in docker-compose.local.yml`),
    ...mentions.projectVolumes
      .filter(({ project }) => project !== facts.projectName)
      .map(({ token }) => `volume ${token} does not belong to project ${facts.projectName}`),
    ...mentions.envNames
      .filter((name) => !facts.envNames.has(name))
      .map((name) => `setting ${name} is not in .env.example`),
  ];
}

export function parseComposeFile(text: string): ComposeFile {
  const services: string[] = [];
  const volumes: string[] = [];
  let projectName = "";
  let section = "";
  for (const line of text.split("\n")) {
    const topLevel = /^([\w-]+):\s*(.*)$/.exec(line);
    if (topLevel) {
      section = topLevel[1];
      if (section === "name") {
        projectName = topLevel[2].trim();
      }
      continue;
    }
    const entry = /^ {2}([\w-]+):\s*$/.exec(line);
    if (!entry) {
      continue;
    }
    if (section === "services") {
      services.push(entry[1]);
    }
    if (section === "volumes") {
      volumes.push(entry[1]);
    }
  }
  return { projectName, services: new Set(services), volumes: new Set(volumes) };
}

export function parseEnvExampleNames(text: string): ReadonlySet<string> {
  return new Set([...text.matchAll(/^(?:#\s*)?([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]));
}
