import env from '../../config/env.js';

/**
 * List-Unsubscribe headers, so mail apps can show their own "Unsubscribe"
 * button. With the API's public address set this is RFC 8058 one-click: the
 * mail app POSTs to `oneClickPath` (under /api/v1) itself. Without it the
 * header just points at the unsubscribe page.
 */
export const listUnsubscribeHeaders = (
  pageUrl: string,
  oneClickPath: string
): Record<string, string> => {
  if (!env.apiUrl) return { 'List-Unsubscribe': `<${pageUrl}>` };
  return {
    'List-Unsubscribe': `<${env.apiUrl}/api/v1${oneClickPath}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
};
