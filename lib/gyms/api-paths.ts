/** Shared by the versioned Next.js proxies so path construction can be unit-tested. */
export function buildVersionedApiPath(version: string, pathParts: string[]): string {
  const clean = pathParts.filter(Boolean).join("/");
  return `/api/${version}/${clean}`;
}
