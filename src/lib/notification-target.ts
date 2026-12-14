export function notificationTarget(data: unknown): string {
  if (typeof data !== 'object' || data === null) return '/';
  const record = data as Record<string, unknown>;

  const payload = record.FCM_MSG as Record<string, unknown> | undefined;
  const options = payload?.fcmOptions as Record<string, unknown> | undefined;
  const link = typeof options?.link === 'string' ? options.link : '';
  if (link) return link;

  const payloadData = payload?.data as Record<string, unknown> | undefined;
  const url = payloadData?.url ?? record.url;
  return typeof url === 'string' && url.length > 0 ? url : '/';
}
