/**
 * Posting to Bluesky and X, for scripts/social.mts. A network without its
 * secrets is skipped with a note, so Bluesky can go live before X has credits.
 *
 * Env: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, X_API_KEY, X_API_SECRET,
 * X_ACCESS_TOKEN, X_ACCESS_SECRET.
 */

import crypto from 'node:crypto';

/** A JSON response, or an error that names the call and its status. */
async function json(label, response) {
  const body = await response.text();
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status} ${body.slice(0, 300)}`);
  try {
    return body ? JSON.parse(body) : {};
  } catch {
    throw new Error(`${label}: HTTP ${response.status}, not JSON: ${body.slice(0, 300)}`);
  }
}

export function configuredNetworks(env = process.env) {
  return {
    bluesky: Boolean(env.BLUESKY_HANDLE && env.BLUESKY_APP_PASSWORD),
    x: Boolean(env.X_API_KEY && env.X_API_SECRET && env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET),
  };
}

/** Bluesky's link facets: the byte range of each URL in UTF-8. */
function linkFacets(text) {
  const encoder = new TextEncoder();
  return [...text.matchAll(/https?:\/\/\S+/g)].map(match => {
    const uri = match[0].replace(/[.,;:)]+$/, '');
    const byteStart = encoder.encode(text.slice(0, match.index)).length;
    return { index: { byteStart, byteEnd: byteStart + encoder.encode(uri).length }, features: [{ $type: 'app.bsky.richtext.facet#link', uri }] };
  });
}

/** The page's own preview (og:title, og:description, og:image), read from its HTML. */
export async function pagePreview(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) return { title: url, description: '', image: null };
  const html = (await response.text()).slice(0, 500_000);
  const meta = (property) => {
    const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)="${property}"[^>]*>`, 'i'))?.[0];
    const content = tag?.match(/content="([^"]*)"/i)?.[1];
    return content ? content.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>') : null;
  };
  const image = meta('og:image');
  return { title: meta('og:title') ?? url, description: meta('og:description') ?? '', image: image ? new URL(image, url).href : null };
}

/**
 * Posts to Bluesky. `images` ({ png, alt, aspect }) are attached with their alt
 * texts; with none, the link gets the page's own preview (Bluesky draws none by itself).
 */
export async function postToBluesky({ text, images = [], link }) {
  const { BLUESKY_HANDLE: identifier, BLUESKY_APP_PASSWORD: password } = process.env;
  if (!identifier || !password) return { skipped: 'no BLUESKY_HANDLE / BLUESKY_APP_PASSWORD secret' };
  const base = 'https://bsky.social/xrpc';
  const session = await json('Bluesky sign-in', await fetch(`${base}/com.atproto.server.createSession`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier, password }),
  }));
  if (!session.accessJwt) throw new Error(`Bluesky sign-in failed: ${JSON.stringify(session)}`);
  const auth = { authorization: `Bearer ${session.accessJwt}` };
  const upload = async (bytes, type) => {
    const result = await json('Bluesky upload', await fetch(`${base}/com.atproto.repo.uploadBlob`, {
      method: 'POST', headers: { ...auth, 'content-type': type }, body: bytes,
    }));
    if (!result.blob) throw new Error(`Bluesky upload failed: ${JSON.stringify(result)}`);
    return result.blob;
  };

  let embed;
  if (images.length) {
    const uploaded = [];
    for (const { png, alt, aspect } of images) uploaded.push({ alt, image: await upload(png, 'image/png'), aspectRatio: aspect });
    embed = { $type: 'app.bsky.embed.images', images: uploaded };
  } else if (link) {
    const preview = await pagePreview(link);
    let thumb;
    if (preview.image) {
      const response = await fetch(preview.image, { signal: AbortSignal.timeout(20_000) });
      const bytes = Buffer.from(await response.arrayBuffer());
      // Bluesky refuses a blob near 1 MB; the preview goes without its picture then.
      if (response.ok && bytes.length < 950_000) thumb = await upload(bytes, response.headers.get('content-type') ?? 'image/png');
    }
    embed = { $type: 'app.bsky.embed.external', external: { uri: link, title: preview.title, description: preview.description, ...(thumb ? { thumb } : {}) } };
  }
  const record = {
    $type: 'app.bsky.feed.post',
    text,
    langs: ['pt'],
    facets: linkFacets(text),
    createdAt: new Date().toISOString(),
    ...(embed ? { embed } : {}),
  };
  const created = await json('Bluesky post', await fetch(`${base}/com.atproto.repo.createRecord`, {
    method: 'POST', headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ repo: session.did, collection: 'app.bsky.feed.post', record }),
  }));
  if (!created.uri) throw new Error(`Bluesky post failed: ${JSON.stringify(created)}`);
  return { url: `https://bsky.app/profile/${session.handle}/post/${created.uri.split('/').pop()}` };
}

const encode = (value) => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/**
 * OAuth 1.0a user-context header. JSON and multipart bodies are not signed;
 * `signed` holds query or form parameters that are.
 */
export function oauthHeader(method, url, keys, { nonce = crypto.randomBytes(16).toString('hex'), timestamp = Math.floor(Date.now() / 1000), signed = {} } = {}) {
  const params = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(timestamp),
    oauth_token: keys.accessToken,
    oauth_version: '1.0',
  };
  const all = { ...signed, ...params };
  const parameterString = Object.keys(all).sort().map(key => `${encode(key)}=${encode(all[key])}`).join('&');
  const base = [method.toUpperCase(), encode(url), encode(parameterString)].join('&');
  const signingKey = `${encode(keys.apiSecret)}&${encode(keys.accessSecret)}`;
  params.oauth_signature = crypto.createHmac('sha1', signingKey).update(base).digest('base64');
  return 'OAuth ' + Object.keys(params).sort().map(key => `${encode(key)}="${encode(params[key])}"`).join(', ');
}

/**
 * Posts to X. `images` ({ png, alt }) are attached; with none, X draws the link's
 * own preview from the page's tags. A post with a link costs more on X's
 * pay-per-use plan (about $0.20 in December 2026); every post here has one.
 */
export async function postToX({ text, images = [] }) {
  const keys = {
    apiKey: process.env.X_API_KEY, apiSecret: process.env.X_API_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN, accessSecret: process.env.X_ACCESS_SECRET,
  };
  if (Object.values(keys).some(value => !value)) return { skipped: 'no X_API_KEY / X_API_SECRET / X_ACCESS_TOKEN / X_ACCESS_SECRET secret' };

  const ids = [];
  for (const { png, alt } of images) {
    const uploadUrl = 'https://api.x.com/2/media/upload';
    const form = new FormData();
    form.append('media', new Blob([png], { type: 'image/png' }), 'estimador.png');
    form.append('media_category', 'tweet_image');
    const upload = await json('X upload', await fetch(uploadUrl, { method: 'POST', headers: { authorization: oauthHeader('POST', uploadUrl, keys) }, body: form }));
    const mediaId = upload?.data?.id ?? upload?.media_id_string;
    if (!mediaId) throw new Error(`X upload failed: ${JSON.stringify(upload)}`);
    const metadataUrl = 'https://api.x.com/2/media/metadata';
    await json('X alt text', await fetch(metadataUrl, {
      method: 'POST',
      headers: { authorization: oauthHeader('POST', metadataUrl, keys), 'content-type': 'application/json' },
      body: JSON.stringify({ id: mediaId, metadata: { alt_text: { text: alt.slice(0, 1000) } } }),
    }));
    ids.push(mediaId);
  }

  const tweetUrl = 'https://api.x.com/2/tweets';
  const tweet = await json('X post', await fetch(tweetUrl, {
    method: 'POST',
    headers: { authorization: oauthHeader('POST', tweetUrl, keys), 'content-type': 'application/json' },
    body: JSON.stringify({ text, ...(ids.length ? { media: { media_ids: ids } } : {}) }),
  }));
  if (!tweet?.data?.id) throw new Error(`X post failed: ${JSON.stringify(tweet)}`);
  return { url: `https://x.com/i/status/${tweet.data.id}` };
}
