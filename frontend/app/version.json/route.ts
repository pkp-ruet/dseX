/**
 * The deploy this server runs (`NEXT_PUBLIC_BUILD_ID`, set by the deploy
 * workflow). A browser tab compares it with the build it loaded: a different
 * mark means the tab is running an old build whose chunk files are gone, so it
 * reloads instead of showing (and reporting) a crash. Built once per deploy.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json({ build: process.env.NEXT_PUBLIC_BUILD_ID ?? "" });
}
