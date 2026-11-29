// Links from the app. UnlessCut has no website of its own yet (the website in this repo is intentionally a
// placeholder and is not published), so the documentation links point at the official LosslessCut documentation.
// Help/support/issue links point at this fork instead. The keys are also used by old released versions, so keep
// them stable and only change their targets.

import { githubUrl, upstreamWebsiteUrl } from './links.ts';

export const appLinkTargets = {
  // Usage documentation is maintained upstream and applies to this fork.
  usage: `${upstreamWebsiteUrl}/docs/getting-started#your-first-cut`,
  faq: `${upstreamWebsiteUrl}/docs/faq`,
  troubleshooting: `${upstreamWebsiteUrl}/docs/troubleshooting`,
  'file-name-template': `${upstreamWebsiteUrl}/docs/file-name-template`,
  'select-segments-by-expression': `${upstreamWebsiteUrl}/docs/expressions#select-segments-by-expression`,
  'edit-segments-by-expression': `${upstreamWebsiteUrl}/docs/expressions#edit-segments-by-expression`,
  'select-tracks-by-expression': `${upstreamWebsiteUrl}/docs/expressions#select-tracks-by-expression`,
  'privacy-policy': `${upstreamWebsiteUrl}/privacy-policy`,
  licenses: `${githubUrl}/blob/master/LICENSE`,
  'latest-release': 'https://api.github.com/repos/mdmdj/unless-cut/releases/latest',
  discussions: `${githubUrl}/discussions`,
  // the issue list
  'bug-report': `${githubUrl}/issues`,
  // the issue form in .github/ISSUE_TEMPLATE
  'feature-request': `${githubUrl}/issues/new?template=3-feature.yml`,
  thanks: githubUrl,
} as const;

export type AppLinkName = keyof typeof appLinkTargets;

export const getAppLinkUrl = (name: AppLinkName) => appLinkTargets[name];
