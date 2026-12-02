let readDemoMode = () => false;

export function configureWorkspaceDatabaseMode(options: { isDemoMode: () => boolean }): void {
  readDemoMode = options.isDemoMode;
}

export function isDemoDatabaseMode(): boolean {
  return readDemoMode();
}
