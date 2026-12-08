# Haint Blue's report service

"Report a problem" in the panel keeps each report on the Mac, then sends it here whenever the
Mac is online. This Cloudflare Worker (`worker.js`) files it as an issue in a private GitHub
repo, with the version, the Mac's model and Haint Blue's recent logs. It fits Cloudflare's
free Workers plan (100,000 requests a day).

The Mac sends to the address in `package/usr/lib/carrel/report-url` (one `https://` line).
Without that file, reports wait on the Mac.

## Setting it up (once, about 10 minutes)

1. **The repo.** On GitHub: New repository, named e.g. `haint-blue-reports`, **Private**.
2. **The token.** GitHub → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token. Name it `haint-blue-reports`; Expiration: No
   expiration (or a date you'll remember: reports stop when it expires); Repository access:
   Only select repositories → `haint-blue-reports`; Permissions → Repository permissions →
   Issues: Read and write. Nothing else. Generate, and copy the token.
3. **The Worker.** Cloudflare dashboard → Workers & Pages → Create → Start with Hello World →
   name it `haint-blue-reports` → Deploy → Edit code. Replace everything with `worker.js`,
   then Deploy.
4. **Its settings.** The Worker → Settings → Variables and Secrets → Add:
   - `REPO`, type Text: `austinallenfoster/haint-blue-reports`
   - `GITHUB_TOKEN`, type Secret: the token from step 2
5. **Limits (required).** Storage & Databases → Workers KV → Create a namespace named
   `haint-blue-reports`. Then the Worker → Settings → Bindings → Add binding → KV namespace:
   variable name `LIMITS`, that namespace. This caps reports at 10 a day from one place and
   200 a day in all, and files a report sent twice only once. Without it the Worker takes no
   reports (the Macs keep them and try again later): its address and header are public, so
   the limits are what stop anyone filling the repo.
6. Send Claude the Worker's address (Settings → Domains & Routes: `https://haint-blue-reports.<you>.workers.dev`).

## Checking it

```sh
node tools/report-worker/test.mjs     # the Worker, with a stand-in GitHub
python3 -I tests/report-test.py       # the Mac's side: kept, sent when online, oldest first
```
