# Install Walkthrough in a capable AI workspace

This package lets your agent process an inspection video inside its own
workspace and send a completed report to your Walkthrough account. The source
video and audio stay in the workspace. Walkthrough receives report text,
finished screenshots and an optional finished PDF.

## Contents

After unzipping `walkthrough-harness.zip`, open the `walkthrough-harness` folder:

```text
README.md
integrations/walkthrough/SKILL.md
integrations/walkthrough/walkthrough.py
integrations/walkthrough/examples/
docs/harness-api.md
```

The skill and helper are usable together in place. For a host with a local skill
directory, install the whole `integrations/walkthrough` folder according to that
host's documented skill-installation process. Installing `SKILL.md` alone will
not install its helper or examples. Do not replace an existing skill without
reviewing your local customizations.

## Check the workspace

The current session needs Python 3.10+, local `ffmpeg` and `ffprobe`, access to
the uploaded video, a reliable native or local transcription capability, and a
model that can inspect actual extracted frames. Optional `reportlab` renders PDF
inside the selected Python runtime; otherwise use the generated HTML and the
workspace's available browser to print it.

From the extracted package root:

```sh
python3 integrations/walkthrough/walkthrough.py preflight --video /path/to/inspection.mp4
```

The agent must verify transcription and visual-analysis access before declaring
those capabilities with `--native-transcript --native-visual-analysis`. The
helper does not contain a transcriber or visual model and never silently sends
your source video to another service. A plain chat attachment is not enough
unless that particular session provides the required tools.

## Connect your Walkthrough account

For a compatible MCP host, add your site's `/mcp` URL through the host's supported
connection flow and sign in to your Walkthrough account when prompted. Approve
the connection for the account that should own the reports. Initial connection
and a media-capable workspace are needed before a drag-and-drop task can run.

For the local Python helper, create a private API key in your Walkthrough
account's Connections page. Store it as the `WALKTHROUGH_API_KEY` secret in your
agent's environment and set `WALKTHROUGH_API_URL` to the HTTPS site origin, such
as `https://your-walkthrough-site.example`. Keep credentials out of prompts,
files, command-line arguments and source control. The helper sends raw binary
artifacts over REST and does not require an MCP connection.

## Use it

Attach a real inspection video to a capable, connected agent session and ask:

> Use Walkthrough to turn this inspection video into a report. Process the
> video, narration, screenshots and PDF here, then send the finished report to
> my Walkthrough account and give me its private review link.

The skill guides local evidence extraction, report preparation, review and
delivery. Private site review is the default. Public sharing requires explicit
approval of the prepared report. The site remains the place to review, edit
and share the result.

If outbound network access is blocked, the helper can produce a downloadable
bundle for manual import or later delivery. It does not claim a live site result
until the server has accepted the completed report.

## Try the offline example

```sh
python3 integrations/walkthrough/examples/make_example.py --out work/demo
```

Add `--pdf` if this Python runtime already has `reportlab`. The example creates
a synthetic test video, extracts real frames from it and produces a sample
report plus a hashed ZIP bundle. It uses no real property and sends nothing to
the internet. See `docs/harness-api.md` for the API contract and full workflow.
