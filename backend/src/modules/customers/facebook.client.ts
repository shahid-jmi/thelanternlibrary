import crypto from 'node:crypto';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { GRAPH_URL, GRAPH_VERSION } from '../../common/constants/meta.js';

export interface FacebookProfile {
  facebookId: string;
  name: string;
  // Facebook leaves this out for people who signed up with only a phone
  // number, or declined to share it.
  email: string | null;
}

const REQUEST_TIMEOUT_MS = 8_000;

const getJson = async (url: URL): Promise<Record<string, unknown> | null> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    logger.warn({ status: response.status, error: body?.error }, 'Facebook API call failed');
    return null;
  }
  return body;
};

/**
 * Finishes Facebook's login dialog on the server: swaps the one-time `code`
 * for an access token (with the app secret, which never leaves the server),
 * then reads the person's id, name and email. Returns null if anything fails.
 */
export const exchangeFacebookCode = async (
  code: string,
  redirectUri: string
): Promise<FacebookProfile | null> => {
  if (!env.facebook) return null;
  const { appId, appSecret } = env.facebook;

  try {
    const tokenUrl = new URL(`${GRAPH_URL}/${GRAPH_VERSION}/oauth/access_token`);
    tokenUrl.search = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    }).toString();
    const token = await getJson(tokenUrl);
    const accessToken = typeof token?.access_token === 'string' ? token.access_token : null;
    if (!accessToken) return null;

    // appsecret_proof proves the call comes from our server, not from
    // someone who got hold of the access token.
    const proof = crypto.createHmac('sha256', appSecret).update(accessToken).digest('hex');
    const meUrl = new URL(`${GRAPH_URL}/${GRAPH_VERSION}/me`);
    meUrl.search = new URLSearchParams({
      fields: 'id,name,email',
      access_token: accessToken,
      appsecret_proof: proof,
    }).toString();
    const me = await getJson(meUrl);
    if (typeof me?.id !== 'string') return null;

    return {
      facebookId: me.id,
      name: typeof me.name === 'string' && me.name ? me.name : 'Reader',
      email: typeof me.email === 'string' && me.email ? me.email.toLowerCase() : null,
    };
  } catch (error) {
    logger.warn({ err: error }, 'Facebook sign-in failed');
    return null;
  }
};
