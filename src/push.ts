// Website: no phone notifications (the in-app bell still works).
export function onNotificationTap(_go: (screen: string, params?: any) => void) { return () => {}; }
export async function getPushToken(): Promise<string | null> { return null; }
export const currentPushToken = (): string | null => null;
