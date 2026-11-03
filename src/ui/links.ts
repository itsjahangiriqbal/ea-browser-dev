// Links out of the extension. EA Browser has no marketing site; the links go to the project's public repository.
// The tag names only the place in the extension the link is on, kept for future use.

/** A page of the project repository (`/docs` lands on the README), tagged with the place that links to it. */
export const websiteUrl = (path: '/' | '/docs', place: 'side-panel' | 'settings' | 'about') =>
  `https://github.com/itsjahangiriqbal/EA-Browser${path === '/docs' ? '#readme' : ''}${`?utm_source=ea-browser&utm_medium=${place}`}`;
