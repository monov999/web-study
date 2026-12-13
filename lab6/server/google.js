import * as oidc from 'openid-client';

const issuer = new URL('https://accounts.google.com');

export function createGoogleAuth({ clientId, clientSecret, redirectUri }) {
  let discovery;

  function getConfiguration() {
    discovery ??= oidc.discovery(issuer, clientId, clientSecret, oidc.ClientSecretPost(clientSecret), {
      execute: [oidc.enableNonRepudiationChecks],
      timeout: 10,
    }).catch(error => {
      discovery = undefined;
      throw error;
    });
    return discovery;
  }

  return {
    async begin() {
      const config = await getConfiguration();
      const codeVerifier = oidc.randomPKCECodeVerifier();
      const state = oidc.randomState();
      const nonce = oidc.randomNonce();
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri,
        scope: 'openid profile',
        state,
        nonce,
        code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
        code_challenge_method: 'S256',
      });
      return { url: url.href, state, nonce, codeVerifier };
    },

    async exchange(callbackUrl, attempt) {
      const config = await getConfiguration();
      const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
        pkceCodeVerifier: attempt.codeVerifier,
        expectedState: attempt.state,
        expectedNonce: attempt.nonce,
      });
      const claims = tokens.claims();
      if (!claims?.sub) throw new Error('Missing Google user identifier');
      return { id: claims.sub, name: claims.name || 'Пользователь Google' };
    },
  };
}
