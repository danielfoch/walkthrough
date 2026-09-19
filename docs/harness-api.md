# Walkthrough harness API

This integration moves inspection computation into the user's capable agent
workspace. The workspace reads the original video, transcribes it, inspects
source frames, writes findings and renders the finished report. Walkthrough
accepts completed JSON plus finished images/PDF and returns a private review
page. It does not run its video transcription, analysis, screenshot or PDF
generation pipeline for these reports.

## What is implemented

- Bearer-key REST ingestion with idempotent inspection creation, byte/hash
  checked image/PDF uploads, result finalization and explicit publication.
- A portable Python client in `integrations/walkthrough/walkthrough.py`, with
  local capability preflight, ffprobe metadata/source hashing, selected ffmpeg
  screenshots, optional audio extraction, HTML/optional PDF rendering, bundle
  validation and resumable delivery. Networking uses only Python's standard
  library. ffmpeg/ffprobe are external local executables; PDF output optionally
  uses an existing `reportlab` installation.
- A packaged `integrations/walkthrough/SKILL.md`, machine-readable example JSON,
  a synthetic offline example, and client tests.
- Remote MCP tools for the same finished-report workflow. This is a server
  surface to connect from compatible hosts; it does not make every chat app
  media-capable or install a connector in the user's account.

The local helper contains no ASR or visual model. A reliable native transcript
or an already available local model must be supplied by the host. The helper
does not call paid transcription services, install dependencies or upload the
source video/audio. A model's observations still need review; file hashes
validate byte identity, not inspection correctness.

## Client support and connection

One-step use starts **after** the integration is installed, a Walkthrough
account is connected through OAuth or an API key, and the host passes its capability preflight.
This repository does not prove that a bare chat attachment works on every plan
or client. Video access, local compute, native transcription, tool authentication
and outbound-network permission differ by host and session.

| Host surface | Integration route and practical limit |
| --- | --- |
| Capable local agents such as Codex or Claude Code | Install the skill and helper, expose local ffmpeg/ffprobe and a transcript/vision capability, and configure an API key. The local Python workflow is runnable. |
| ChatGPT Work / Codex | A capable Work session can execute the skill/helper when source files, media dependencies and authorized network access are available. [Work execution and network controls](https://learn.chatgpt.com/docs/enterprise/chatgpt-work-overview) depend on the session and workspace. Ordinary ChatGPT attachment support is not an end-to-end guarantee. The [plugin file APIs](https://developers.openai.com/plugins/reference) are a separate possible adapter; provider file-reference ingestion is **not implemented here**. |
| Claude chat | [Documented ordinary chat uploads](https://support.claude.com/en/articles/8241126-upload-files-to-claude) list documents/images; they do not establish direct MP4/MOV processing. A [remote connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) can connect to `/mcp` using this server's OAuth flow, but a connector does not supply local video tools. Use a capable Desktop/Claude Code runtime for the helper, or a previously completed bundle. Actual provider connection testing remains a deployment check. |
| Grok Bot | The [Grok Bot runtime](https://docs.x.ai/grok-bot/overview) provides a persistent cloud computer with files and a terminal. It can potentially execute the helper when the required dependencies, transcript/vision support and credentials are available. Ordinary Grok chat is a different surface. |
| Meta Muse | The [Muse architecture](https://research.meta.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse) provides a Linux VM and custom API/CLI connections; Sentinel controls outbound requests. Verify the actual media toolchain and publication permission. A native Walkthrough connector is not shipped here. |

For provider-specific installation, use that host's currently supported skill,
MCP, app or action mechanism. The server implements OAuth authorization-code
connections with PKCE and dynamic registration for public clients, alongside
static API keys. Provider marketplace approval and provider-specific one-click
installation are separate work. Live ChatGPT/Claude account connection flows
must still be verified against the deployed origin. Keep private API keys in
host secret storage.

## Run the offline example

From the repository root:

```sh
python3 integrations/walkthrough/examples/make_example.py --out work/harness-demo
```

Add `--pdf` when the selected Python runtime already has `reportlab`. This
generates a four-second synthetic test pattern with silent audio, two actual
decoded frames, an HTML report and a hashed bundle/ZIP. It makes no claim about
property conditions and does not contact the server. The synthetic fixture is
clearly labeled; no narration is invented for its silent audio.

Tests:

```sh
python3 -m unittest discover -s integrations/walkthrough/tests -v
```

## Real inspection workflow

Run preflight, obtain a reliable in-harness transcript, select and visually
inspect actual evidence frames, and author result JSON. Preserve the source
file. All timestamps are seconds from the original video's start. Use exact
probed duration. An untimed native transcript can use `utterances: []`; omit
unsupported finding timestamps rather than inventing them.

```sh
python3 integrations/walkthrough/walkthrough.py preflight --video inspection.mp4 --native-transcript --native-visual-analysis
python3 integrations/walkthrough/walkthrough.py probe inspection.mp4
python3 integrations/walkthrough/walkthrough.py extract inspection.mp4 --timestamps 12.4 48.2 --out work/frames
python3 integrations/walkthrough/walkthrough.py render --property work/property.json --result work/result.json --frames work/frames/frames.json --out work/report.html --pdf-out work/report.pdf
python3 integrations/walkthrough/walkthrough.py pack --video inspection.mp4 --property work/property.json --result work/result.json --frames work/frames/frames.json --pdf work/report.pdf --harness-name "Codex" --out work/bundle
```

The preflight flags mean the agent has already verified native/local transcript
and visual-analysis support; they do not test a model's abilities. Without a PDF
runtime, omit `--pdf-out`, print the escaped HTML using an available local browser,
or omit `--pdf` when packaging. HTML image paths are local copies. Keep the HTML
and its adjacent image directory together.

Configure `WALKTHROUGH_API_URL` to the site origin and `WALKTHROUGH_API_KEY` using
your harness's secret manager or protected environment. Then:

```sh
python3 integrations/walkthrough/walkthrough.py publish work/bundle/bundle.json
```

This command returns the **private review URL**. Despite its command name, it
does not enable public sharing by default. After explicit approval of the
prepared report, add `--publish --approved` to enable sharing. The client uses
HTTPS except for localhost development and refuses redirects to avoid forwarding
credentials. Retries retain the same idempotency key. A `delivery.json` receipt
omits the API key and sharing password; a password returned by explicit publication
is printed only in the immediate command result for the authorized user.

## REST contract

The schema source of truth is `src/lib/harness/contracts.ts`. Send
`Authorization: Bearer <private key>`. JSON requests use `Content-Type:
application/json`; binary uploads use their declared type.

1. `POST /api/v1/inspections` creates or resumes an owned inspection. The JSON
   body has `idempotencyKey`, `property`, `harness` and `artifacts`. Reusing a key
   for incompatible creation data is a conflict, not a second report.
2. `PUT /api/v1/inspections/{id}/artifacts/{key}` uploads one raw JPEG, PNG, WebP
   or PDF. Its declared content type, byte length and SHA-256 must match.
3. `PUT /api/v1/inspections/{id}/result` submits the finished transcript, report
   analysis and findings, and links uploaded artifacts. It moves the report to
   review; it does not enqueue processing or payment.
4. `GET /api/v1/inspections/{id}` returns owned status, upload completion and
   review/share links.
5. `POST /api/v1/inspections/{id}/publish` with `{"approved":true}` enables sharing.

Create shape:

```json
{
  "idempotencyKey": "stable-key-for-this-prepared-bundle",
  "property": {"address": "123 Example Street", "city": "Toronto"},
  "harness": {
    "name": "Codex",
    "model": "optional model identifier",
    "sourceSha256": "64 hexadecimal characters from the original video",
    "durationSec": 240.5
  },
  "artifacts": [{
    "key": "frame_001",
    "kind": "image",
    "contentType": "image/jpeg",
    "byteLength": 12345,
    "sha256": "64 hexadecimal characters from the finished image"
  }]
}
```

The displayed hashes/lengths are explanatory placeholders; the CLI computes
actual values. Optional property fields are `region`, `postal`, `clientName`
and calendar `inspectionDate` (`YYYY-MM-DD`); optional harness metadata includes
`model` and `version`. Keys allow letters, digits, `_` and `-`. Artifact keys are
1–80 characters; idempotency keys are 8–120. Limits are 3 MiB per artifact, 100
artifacts and 100 MiB aggregate. Source duration is positive and at most 24 hours.

Finalization uses the shape in
`integrations/walkthrough/examples/result.json`. Every `processing` field must
be `"harness"`. `transcript` includes `text`, `durationSec`, and ordered
`utterances: [{start,end,text,speaker?}]`. `analysis` includes `headline`,
`overview`, `conditionSummary`, `topPriorities`, `positives` and nullable
`scopeNotes`. Each finding has `key`, `section`, `title`, `severity`,
`whatWeFound`, `whatItMeans`, `whatToDo`, and `artifactKeys`. Optional fields are
`timestampSec`, `timestampEndSec`, `transcriptQuote`, `location`, `costBand`
and `glossary: [{term,plainEnglish}]`. Omit unsupported optional fields; use
`null` only where the schema permits it.

Sections: `roof`, `exterior`, `grounds`, `structure`, `roofspace`, `electrical`,
`plumbing`, `hvac`, `interior`, `kitchen`, `bathrooms`, `garage`, `fireplace`,
`safety`, `other`. Severities: `safety`, `major`, `minor`, `maintenance`, `note`.
Cost bands: `under_500`, `500_2500`, `2500_10000`, `over_10000`, `unknown`.
`coverArtifactKey` references a finished image; `renderedArtifactKey` references
the optional finished PDF. Findings can reference only image artifacts.

## MCP contract

Connect a compatible host to the site's `/mcp` endpoint using the host's OAuth
connection flow; sign in to Walkthrough and approve the connection for the
account that will own the reports. Hosts that support private static Bearer keys
can use those instead. Available tools mirror REST:

- `walkthrough_create_inspection`: create JSON directly.
- `walkthrough_get_inspection`: `{inspectionId}`.
- `walkthrough_upload_artifact`: `{inspectionId, artifactKey, contentType, dataBase64}`.
- `walkthrough_finalize_inspection`: `{inspectionId, result}`.
- `walkthrough_publish_inspection`: `{inspectionId, approved: true}`.

Base64 overhead makes REST binary upload preferable when available. Neither
transport transfers original media, fetches arbitrary media URLs nor runs a
remote AI/ASR/rendering service.

The endpoint supports Streamable HTTP with JSON responses for protocol versions
`2025-03-26`, `2025-06-18`, and `2025-11-25`. Send `initialize`, followed by
`notifications/initialized`, and carry the negotiated `MCP-Protocol-Version`
header on subsequent requests. POST requests must accept both `application/json`
and `text/event-stream`; this server returns JSON. Notifications receive empty
HTTP 202 responses. It does not issue session IDs or open SSE streams;
authenticated GET/DELETE requests return 405. The `2026-07-28` lifecycle is not
implemented. See the [supported transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).

Artifacts are limited to 3 MiB decoded; the complete MCP request is limited to
4,250,000 bytes. REST JSON request bodies are limited to 1 MiB. Server limits
and authentication requirements are also published at `/api/v1/capabilities`;
the generated OpenAPI contract is at `/api/v1/openapi`.

## OAuth connection contract

The deployed site's canonical HTTPS origin advertises these routes:

- `/.well-known/oauth-authorization-server`: authorization server metadata.
- `/.well-known/oauth-protected-resource` and
  `/.well-known/oauth-protected-resource/mcp`: MCP resource metadata.
- `POST /api/oauth/register`: dynamic registration of public clients with
  `token_endpoint_auth_method: "none"` and approved redirect URI rules.
- `/oauth/authorize`: account sign-in and explicit connection consent.
- `POST /api/oauth/token`: authorization-code exchange using PKCE S256 and
  refresh-token rotation.
- `POST /api/oauth/revoke`: credential revocation.

Clients request the `walkthrough:inspections` scope and the exact resource
`https://YOUR_SITE/mcp`. Resource targeting is required; do not substitute an
arbitrary callback or upload URL. Access tokens expire after one hour. Refresh
tokens have an absolute 90-day lifetime, rotate on use, and replay revokes their
token family. The flow does not fetch client-metadata URLs, issue confidential
client secrets, or implement implicit/password grants. OAuth gives tools access
to the authorized account; it does not add video decoding or transcription
capabilities to the chat host.

## Portable bundle and network-restricted hosts

The package layout is:

```text
bundle.json
artifacts/frame_001.jpg
artifacts/rendered_report.pdf  (optional)
```

`bundle.json` contains `{schemaVersion:1, create:<create body>, result:<result
body>, files:{"frame_001":"artifacts/frame_001.jpg"}}`. `files` is local packaging
metadata and is never sent to the REST create endpoint. The client rejects path
escapes, digest/size mismatches, out-of-duration timestamps, undefined evidence
references and inappropriate file signatures before delivery. The server remains
the final schema authority and independently checks uploads.

```sh
python3 integrations/walkthrough/walkthrough.py validate work/bundle/bundle.json
python3 integrations/walkthrough/walkthrough.py archive work/bundle/bundle.json --out work/walkthrough-bundle.zip
```

If the harness cannot send outbound authenticated requests, return this bundle
for download/manual import or resume delivery from a capable machine. This is
a real fallback, not a completed site result. Do not claim a report URL exists
until the API returns a successfully finalized inspection.
