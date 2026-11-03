// The page Chrome opens after EA Browser is removed: the project's public repository.
export const UNINSTALL_FORM = 'https://github.com/itsjahangiriqbal/EA-Browser';

/** Sets the page at worker start. */
export function setUninstallPage(): void {
  void chrome.runtime.setUninstallURL(UNINSTALL_FORM).catch(error => console.error('[uninstall] page not set', error));
}
