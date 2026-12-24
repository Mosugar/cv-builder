/** Public repository, used for the footer and the "Star on GitHub" link. */
export const REPO_URL = 'https://github.com/Mosugar/cv-builder';

export const AUTHORS = [
  { name: 'Ali Yara', url: 'https://github.com/aliyara290' },
  { name: 'Mohamed Sekkar', url: 'https://github.com/Mosugar' },
] as const;

/** The public address. Canonical links, the sitemap and social previews use it. */
export const SITE_URL = 'https://cv-ats-gratuit.vercel.app';

/** Former public addresses. Visitors there are sent to SITE_URL, unless they have CVs saved at the old address. */
export const OLD_HOSTS = ['cv-builder-six-nu.vercel.app'];
