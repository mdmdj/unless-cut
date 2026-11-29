// eslint-disable-next-line unicorn/prefer-export-from -- githubUrl is also used in this module
import { githubUrl } from './links.ts';
import { getAppLinkUrl } from './websiteUrls.ts';

export { supportEmail } from './links.ts';
export { upstreamGithubUrl as upstreamUrl } from './links.ts';

// This fork has no website yet, so the app's home page is its GitHub repository.
export const homepageUrl = githubUrl;
export const getReleaseUrl = (version: string) => `${githubUrl}/releases/tag/v${version}`;
export const compareReleasesUrl = (fromVersion: string, toVersion: string) => `${githubUrl}/compare/v${fromVersion}...v${toVersion}`;
export const licensesUrl = getAppLinkUrl('licenses');
export const thanksUrl = getAppLinkUrl('thanks');
export const discussionsUrl = getAppLinkUrl('discussions');
// Link to the official LosslessCut docs (and anything that may move) only through websiteUrls.ts, see the rules there.
export const usageUrl = getAppLinkUrl('usage');
export const faqUrl = getAppLinkUrl('faq');
export const featureRequestUrl = getAppLinkUrl('feature-request');
export const publicBugReportUrl = getAppLinkUrl('bug-report');
export const troubleshootingUrl = getAppLinkUrl('troubleshooting');
export const exportedFileNameTemplateHelpUrl = getAppLinkUrl('file-name-template');
export const selectSegmentByExpressionHelpUrl = getAppLinkUrl('select-segments-by-expression');
export const editSegmentByExpressionHelpUrl = getAppLinkUrl('edit-segments-by-expression');
export const changeEnabledStreamsExpressionHelpUrl = getAppLinkUrl('select-tracks-by-expression');
