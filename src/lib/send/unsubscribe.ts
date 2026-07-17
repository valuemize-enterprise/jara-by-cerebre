/** The base URL this app is reachable at — needed to build absolute
 * unsubscribe links that work from inside an email client, which
 * has no concept of "relative to the current page." */
function getAppBaseUrl(): string {
  return process.env.AUTH_URL || "http://localhost:3000";
}

/** Every SendRecord's id doubles as an unsubscribe token — cuids are
 * unique and effectively unguessable, and reusing the id avoids a
 * whole extra model just to store a token that would only ever map
 * 1:1 back to the same row anyway. */
export function buildUnsubscribeUrl(sendRecordId: string): string {
  return `${getAppBaseUrl()}/api/unsubscribe/${sendRecordId}`;
}
