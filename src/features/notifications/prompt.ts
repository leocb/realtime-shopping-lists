export type NotificationPromptState = {
  supported: boolean;
  configured: boolean;
  permission: NotificationPermission | 'unsupported';
  prompted: boolean;
  enabled: boolean;
  requiresInstall: boolean;
};

export function shouldPromptForNotifications(state: NotificationPromptState): boolean {
  return (
    state.supported &&
    state.configured &&
    state.enabled &&
    !state.prompted &&
    state.permission === 'default' &&
    !state.requiresInstall
  );
}
