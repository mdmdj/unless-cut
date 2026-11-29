// UnlessCut does not publish binary releases yet, so there is nothing to check for.
// When releases are enabled, point `latest-release` in src/common/websiteUrls.ts at the fork's releases API
// and restore the update check below.
export async function checkNewVersion(): Promise<string | undefined> {
  return undefined;
}
