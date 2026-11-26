import { getAuthenticatedUser } from "@/lib/auth";
import { getLiveWallProjects } from "@/lib/data/monitoring";
import { LiveWall } from "@/components/monitoring/live-wall";

export const metadata = { title: "Live Wall" };

export default async function LiveWallPage() {
  const { user } = await getAuthenticatedUser();
  const projects = await getLiveWallProjects(user.id);
  return <LiveWall projects={projects} />;
}
