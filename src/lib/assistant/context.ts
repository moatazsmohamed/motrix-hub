import "server-only";

import {
  getAssistantActivity,
  getAssistantIntegrations,
  getAssistantMonitoring,
  getAssistantSummary,
  listAssistantDeployments,
  listAssistantProjects,
} from "./data";

export async function buildAssistantContext(ownerId: string) {
  const [summary, projects, deployments, monitoring, integrations, activity] = await Promise.all([
    getAssistantSummary(ownerId),
    listAssistantProjects({ ownerId, page: 1, limit: 20 }),
    listAssistantDeployments({ ownerId, limit: 10 }),
    getAssistantMonitoring(ownerId),
    getAssistantIntegrations(ownerId),
    getAssistantActivity(ownerId),
  ]);

  return {
    summary,
    projects: projects.items.map((project) => ({
      id: project.id,
      name: project.name,
      status: project.status,
      framework: project.framework,
      health: project.health_status,
      productionUrl: project.production_url,
      repository: project.github_full_name,
      vercelProject: project.vercel_project_name,
      responseTimeMs: project.response_time_ms,
      lastDeployment: project.last_deployed_at,
    })),
    recentDeployments: deployments.slice(0, 10),
    monitoring: {
      current: monitoring.projects.slice(0, 30),
      recentFailures: monitoring.recentFailures.slice(0, 10),
    },
    integrations,
    recentActivity: activity.slice(0, 10),
  };
}

export type AssistantBrainContext = Awaited<ReturnType<typeof buildAssistantContext>>;
