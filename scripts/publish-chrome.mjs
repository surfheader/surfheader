// Publishes the Chrome build through the Chrome Web Store API (v2).
//
//   node scripts/publish-chrome.mjs status
//     Prints what the store has for the extension. Read-only; use it to check credentials.
//   node scripts/publish-chrome.mjs publish <chrome.zip> <version>
//     Uploads the zip and submits it for review; it's published automatically once approved.
//
// Resumable: if the store already has <version> submitted or published, nothing is uploaded.
// If an older version is still in review, it stops instead of uploading over that submission.
//
// Credentials come from CWS_CLIENT_ID, CWS_CLIENT_SECRET, and CWS_REFRESH_TOKEN (an OAuth client
// and a refresh token for the account that owns the item), plus CWS_PUBLISHER_ID and
// CWS_EXTENSION_ID. See README → Releasing. They're never printed.
//
// With none of them set, `publish` skips with a notice, so releases work before the store is set up.
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { planUpload, revisionVersions } from './chrome-web-store-plan.mjs';

const API = 'https://chromewebstore.googleapis.com';
const UPLOAD_POLL_MS = 5_000;
const UPLOAD_TIMEOUT_MS = 5 * 60_000;
const ENV = [
  'CWS_CLIENT_ID',
  'CWS_CLIENT_SECRET',
  'CWS_REFRESH_TOKEN',
  'CWS_PUBLISHER_ID',
  'CWS_EXTENSION_ID',
];

const [command, zipPath, version] = process.argv.slice(2);
const usage = 'Usage: publish-chrome.mjs status | publish <chrome.zip> <version>';
if (command === 'publish' ? !zipPath || !version : command !== 'status') fail(usage);

const missing = ENV.filter((name) => !process.env[name]);
if (missing.length === ENV.length && command === 'publish') {
  console.log("::notice::Chrome Web Store secrets aren't set; skipping the store upload.");
  process.exit(0);
}
if (missing.length > 0) fail(`Set ${missing.join(', ')} (see README → Releasing).`);

const env = Object.fromEntries(ENV.map((name) => [name, process.env[name]]));
const item = `publishers/${env.CWS_PUBLISHER_ID}/items/${env.CWS_EXTENSION_ID}`;
const token = await getAccessToken();

const status = await fetchStatus();
if (command === 'status') {
  describe('Published', status.publishedItemRevisionStatus);
  describe('Submitted', status.submittedItemRevisionStatus);
  if (status.takenDown) console.log('The item has been taken down.');
  if (status.warned) console.log('The item has a policy warning; check the developer dashboard.');
  process.exit(0);
}

const plan = planUpload(status, version);
console.log(plan.reason);
if (plan.action === 'skip') process.exit(0);
if (plan.action === 'blocked') fail(plan.reason);

let upload = await api(`/upload/v2/${item}:upload`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/zip' },
  body: readFileSync(zipPath),
});
// The reference names the in-progress state both IN_PROGRESS and UPLOAD_IN_PROGRESS.
const deadline = Date.now() + UPLOAD_TIMEOUT_MS;
while (/IN_PROGRESS$/.test(upload.uploadState ?? '')) {
  if (Date.now() > deadline) fail('The upload is still processing; re-run this release later.');
  await sleep(UPLOAD_POLL_MS);
  upload = { uploadState: (await fetchStatus()).lastAsyncUploadState };
}
if (upload.uploadState !== 'SUCCEEDED') fail(`Upload failed (${upload.uploadState}).`);
if (upload.crxVersion && upload.crxVersion !== version) {
  fail(`Uploaded ${upload.crxVersion}, expected ${version}.`);
}
console.log(`Uploaded ${version}.`);

const published = await api(`/v2/${item}:publish`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }),
});
for (const { reason, description } of published.warningInfo?.warnings ?? []) {
  console.log(`::warning::Chrome Web Store: ${reason}: ${description}`);
}
console.log(`Submitted ${version} (${published.state}). It's published once the review passes.`);

function describe(label, revision) {
  if (!revision) return console.log(`${label}: none`);
  console.log(`${label}: ${revisionVersions(revision).join(', ') || '?'} (${revision.state})`);
}

function fetchStatus() {
  return api(`/v2/${item}:fetchStatus`);
}

async function getAccessToken() {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: env.CWS_CLIENT_ID,
      client_secret: env.CWS_CLIENT_SECRET,
      refresh_token: env.CWS_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) {
    fail(
      `Couldn't get an access token (${response.status} ${body.error ?? ''}). Check the OAuth secrets.`,
    );
  }
  return body.access_token;
}

async function api(path, { headers, ...init } = {}) {
  const response = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...headers },
  });
  const text = await response.text();
  if (!response.ok) fail(`${init.method ?? 'GET'} ${path} failed (${response.status}): ${text}`);
  return text ? JSON.parse(text) : {};
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
