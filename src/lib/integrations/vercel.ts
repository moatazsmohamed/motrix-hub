import "server-only";

export type VercelUser = {
  id: string;
  username: string;
  name: string | null;
  avatar: string | null;
};

export type VercelProject = {
  id: string;
  name: string;
  framework: string | null;
  updatedAt: number;
  link?: {
    org?: string;
    repo?: string;
  } | null;
  targets?: {
    production?: {
      alias?: string[];
    };
  };
  latestProduction?: {
    alias?: string[];
  };
};

export type VercelDeployment = {
  id: string;
  uid: string;
  projectId: string;
  url: string;
  state: "QUEUED" | "BUILDING" | "READY" | "ERROR" | "CANCELED";
  target: "production" | "preview" | null;
  created: number;
  ready?: number;
  buildingTime?: number;
  meta?: {
    githubCommitRef?: string;
    githubCommitSha?: string;
    githubCommitMessage?: string;
  };
};

function getVercelConfig() {
  const token = process.env.VERCEL_API_TOKEN?.trim();
  const teamId = process.env.VERCEL_TEAM_ID?.trim();
  if (!token) throw new Error("VERCEL_API_TOKEN is not configured.");
  if (!teamId) throw new Error("VERCEL_TEAM_ID is not configured.");
  return { token, teamId };
}

async function vercelRequest<T>(path: string, params: Record<string, string | number | undefined> = {}) {
  const { token, teamId } = getVercelConfig();
  const url = new URL(`https://api.vercel.com${path}`);
  url.searchParams.set("teamId", teamId);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const message = response.status === 401 ? "Vercel authorization expired." : `Vercel API request failed (${response.status}).`;
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export async function fetchVercelUser() {
  const result = await vercelRequest<{ user: VercelUser }>("/v2/user");
  return result.user;
}

export async function fetchVercelProjects() {
  const result = await vercelRequest<{ projects: VercelProject[] }>("/v9/projects", { limit: 100 });
  return result.projects;
}

export async function fetchRecentVercelDeployments(limit = 100) {
  const result = await vercelRequest<{ deployments: VercelDeployment[] }>("/v6/deployments", { limit });
  return result.deployments;
}

export function vercelProductionUrl(project: VercelProject) {
  const alias = project.targets?.production?.alias?.[0] ?? project.latestProduction?.alias?.[0];
  return alias ? (alias.startsWith("http") ? alias : `https://${alias}`) : null;
}

export async function redeployVercelDeployment({
  projectName,
  deploymentId,
  target,
}: {
  projectName: string;
  deploymentId: string;
  target: "production" | "preview";
}) {
  const { token, teamId } = getVercelConfig();
  const url = new URL("https://api.vercel.com/v13/deployments");
  url.searchParams.set("teamId", teamId);
  url.searchParams.set("forceNew", "1");
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: projectName,
      deploymentId,
      ...(target === "production" ? { target: "production" } : {}),
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Vercel redeploy failed (${response.status}).`);
  return response.json() as Promise<{ id: string; url?: string; readyState: string; target: string | null }>;
}
