# Can an owner's Claude edit the site through a Payload connector?

Research for issue #71 (child of wayfinder map #70). Researched 2026-12-22 by reading the published
`@payloadcms/plugin-mcp` packages, the Payload source at release tags, and Anthropic's docs.
**Nothing was installed or run**, so there has been no end-to-end connection test.

## Short answer

**Yes, after a Payload upgrade, and without building OAuth.** The official plugin gives Claude
find/create/update/delete tools for the collections and globals we choose. Claude's custom connectors
accept a fixed key in a request header on every plan, Max included, which is the sign-in the plugin uses.

Limits that matter:

1. **Don't use the 3.81.0 plugin.** Use 3.88.0 or later, in practice the current 3.x (3.97.0). That
   means upgrading Payload, Next.js and Node as well.
2. **Bookings and clients can be left out completely**: a collection not listed in the plugin config has
   no tool. Per-field limits come from Payload's own access rules, which we would have to write.
3. **No photo uploads** in the 3.x plugin. Claude can attach a photo that is already in the admin.
4. **Changes go live by default.** The plugin can't force drafts and has no undo tool; both need Payload
   versions plus a rule of ours.
5. **It adds a table**, so it needs a hand-written migration on both clinics. `disabled: true` turns it
   off for one clinic while keeping the schema the same.

## 1. Which version works with our Payload 3.81

- A matching plugin 3.81.0 exists. Each release pins its peer dependency to **exactly** the same Payload
  version (`"payload": "3.81.0"`), so plugin and Payload move together
  ([3.81.0 manifest](https://registry.npmjs.org/@payloadcms/plugin-mcp/3.81.0),
  [3.97.0 manifest](https://registry.npmjs.org/@payloadcms/plugin-mcp/3.97.0)).
- 3.81.0 is unsuitable for this job. Comparing every stable release from 3.81.0 to 3.97.0, these gaps
  are all closed in **3.88.0**:

| Up to 3.87.1 | From 3.88.0 |
| - | - |
| Global tools call Payload without `overrideAccess: false`, so **a global's access rules are skipped** ([3.81 source](https://github.com/payloadcms/payload/blob/v3.81.0/packages/plugin-mcp/src/mcp/tools/global/update.ts); the Local API default is `true`, [source](https://github.com/payloadcms/payload/blob/v3.81.0/packages/payload/src/globals/operations/local/update.ts)) | Global access rules apply ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/mcp/tools/global/update.ts)) |
| No access rules on the key collection, so any logged-in user can manage any key ([advisory](https://github.com/payloadcms/payload/security/advisories/GHSA-2q76-m6w6-qgc6)) | Users manage only their own keys |
| An MCP key is also a valid login for Payload's normal REST API, where the per-key tool checkboxes don't apply | Payload core refuses MCP keys there ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/payload/src/index.ts)) |
| The update tool takes a server `filePath` | Removed |

- Other plugin advisories are fixed in 3.88.0 and
  [3.90.0](https://github.com/payloadcms/payload/security/advisories/GHSA-h5rh-4jwf-738p).
- **Cost of 3.97.0:** `@payloadcms/next` needs Next.js `>=16.4.5` on the 16 line (we lock 16.2.2)
  ([manifest](https://registry.npmjs.org/@payloadcms/next/3.97.0)), and Payload needs Node `^22.23.5`,
  `^24.22.3` or `>=26.13.1` ([manifest](https://registry.npmjs.org/payload/3.97.0)).
- The plugin imports `typescript` at runtime but doesn't declare it. Our Docker image copies all of
  `node_modules`, dev dependencies included, so it is present today. If the image is ever pruned,
  `typescript` must become a normal dependency.

## 2. Sign-in

**The plugin.** Two header formats circulate because they belong to different major versions:

| Version | Header | Key stored in |
| - | - | - |
| 3.x, both 3.81 and 3.97 ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/endpoints/resolveAccessSettings.ts)) | `Authorization: Bearer <key>` | `payload-mcp-api-keys` |
| 4.0 beta ([docs on `main`](https://github.com/payloadcms/payload/blob/main/docs/plugins/mcp.mdx)) | `Authorization: users API-Key <key>`, or OAuth | the users collection |

The endpoint is `POST /api/mcp`. `overrideAuth` can replace the key check with our own.

**Claude.** Fixed credentials in request headers work for custom connectors on "Free, Pro, Max, Ultra,
Team, and Enterprise plans" ([connector docs](https://claude.com/docs/connectors/custom/add-unlisted#authenticate-with-request-headers),
[auth types](https://claude.com/docs/connectors/building/authentication)). `Authorization` is a standard
header, so it doesn't need Anthropic's approval.

| Surface | Works with the key? |
| - | - |
| claude.ai (web) | Yes. Add custom connector → **API key**, sent as **Authorization: Bearer**. In the older dialog, add a request header with the value `Bearer <key>` |
| Desktop app | Yes, remote connectors |
| Mobile app | Yes for using it ([surfaces](https://claude.com/docs/connectors/getting-started#where-connectors-work)). The docs don't say whether one can be added there, so add it on the web |
| Claude Code | Yes. It picks up claude.ai connectors ([docs](https://code.claude.com/docs/en/mcp#use-mcp-servers-from-claude-ai)), or use `claude mcp add --transport http … --header "Authorization: Bearer <key>"` |

- **OAuth isn't needed anywhere for this.**
  [Discussion 16745](https://github.com/payloadcms/payload/discussions/16745) says claude.ai accepts only
  OAuth. Anthropic's current docs contradict that.
- **OAuth isn't available on 3.x.** It shipped in 4.0.0-beta.8 and a maintainer wrote that it
  "won't be backported to 3.x" ([PR 19036](https://github.com/payloadcms/payload/pull/19036)). v4 is still
  beta (4.0.0-beta.15).
- Claude connects **from Anthropic's servers**, so `/api/mcp` must be reachable on port 443. A firewall or
  bot filter in front of the site must let it through.
- A saved key can't be edited: to rotate it, remove the connector and add it again. On our side, deleting
  the key in the admin stops it.
- In Claude each tool can be set to **Always allow**, **Needs approval** or **Blocked**. The owner controls
  that, so it is a convenience and not our security boundary.

## 3. Limits per collection, operation and field

There are three layers, and a call must pass all of them:

1. **Plugin config (code).** Only listed collections and globals get tools, per operation:
   `enabled: { find: true, update: true }`. An unlisted collection has no tool and no checkbox, so nobody
   can enable it from the admin
   ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/mcp/getMcpHandler.ts)).
2. **The key (admin).** One checkbox per enabled operation, off by default, changeable at any time.
3. **Payload access rules.** Collection tools run with `overrideAccess: false` as the user linked to the
   key, in 3.81 too. Globals do so from 3.88.0. **So yes, the key owner's rules apply.**

**Bookings and clients:** leave `bookings`, `clients` and `audit-log` out of the config. Leave out
`reviews` too, since it holds reviewers' private surname and email, and `users`.

Details to design for:

- **Fields:** the plugin has no field setting. Use field-level `access.read` and `access.update`; a denied
  update is dropped without an error
  ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/payload/src/fields/hooks/beforeValidate/promise.ts)),
  so Claude may report success for a value that didn't change. `overrideResponse` can hide output, but it
  is a text filter, not access control.
- **A restricted login needs role-based rules.** Payload's default is "any logged-in user"
  ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/payload/src/auth/defaultAccess.ts)),
  so a new role limits nothing until the collections check it.
- **Related records:** find accepts `depth`, which fills in linked documents under their own read rules.
  `practitioners` links to `users`, so `users` needs a read rule for this login.
- **Bulk changes:** the update and delete tools also accept a `where` filter, so one call can change or
  delete many records. Leaving delete off removes the worse half.

## 4. Globals, rich text, photos and drafts

| | 3.97.0 plugin |
| - | - |
| **Globals** | Yes: find and update for `clinic-settings`. Which fields are open is up to field access rules |
| **Rich text** | Yes, as raw Lexical JSON. The tool schema checks only the outer shape ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/richtext-lexical/src/index.ts)); Payload's field validation runs on save. There is no Markdown input, and an edit resends the whole body. A small custom tool could accept Markdown through Payload's [`convertMarkdownToLexical`](https://github.com/payloadcms/payload/blob/v3.97.0/docs/rich-text/converting-markdown.mdx) |
| **Photo upload** | **No.** The create tool has no file input ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/mcp/tools/resource/create.ts)) and Payload rejects an upload document without a file ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/payload/src/collections/operations/create.ts)). Editing alt text and attaching an existing photo by ID work |
| **Drafts** | Only partly. The tools take a `draft` flag, but it defaults to `false` and has no effect until the collection has Payload drafts turned on. None of ours has |

- **Photos can't be passed from the chat either.** Claude sends files only to connectors added from
  Anthropic's directory, not to ones added by URL
  ([docs](https://claude.com/docs/connectors/building/files#requirements-for-file-transfers)). Payload v4 has
  an upload tool, but it is beta and untested with Claude here.
- **Draft-first must be enforced by us**, for example with a hook that forces draft status when
  `req.payloadAPI === 'MCP'` (the plugin sets this) or when the user has the Claude role. Today
  `blog-posts.status` defaults to published, so a post Claude creates without a status is public at once.
- **Undo:** the 3.x plugin has no version tools. With Payload versions on, a person restores in the admin.

## 5. Database and per-clinic switch

- The plugin always adds the `payload-mcp-api-keys` collection
  ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/collections/createApiKeysCollection.ts)):
  the key fields, the linked user, a label and description, **one boolean per enabled operation**, and one
  per custom tool, prompt or resource. Payload also links it from its locked-documents and preferences
  tables. Exact column names were not generated here.
- So **every collection, operation or custom tool enabled later is another migration**. It pays to settle
  the full list first.
- **Per clinic:** `disabled: true` keeps the collection and drops the endpoint, and the source says this is
  meant to keep the schema consistent for migrations
  ([source](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-mcp/src/index.ts)). Pass the
  **same options on both clinics** and set only `disabled` from a clinic profile flag.
- **List only collections registered on both clinics.** An enabled slug that isn't registered makes tool
  registration throw. `practitioners` is registered on both; `practitioner-schedules` and
  `practitioner-time-off` exist only on Vilnius.
- The Payload upgrade may bring schema changes of its own. Not checked.

## 6. The smallest alternative

If the table, the generic tools or the missing photo and draft handling are a problem, write **our own small
MCP endpoint** in the app: a few purpose-built tools ("save blog draft", "change price", "update page text")
that call Payload's Local API with `overrideAccess: false`, behind a key in an env var. It uses the same
Claude connector and needs no OAuth.

| | Official plugin (3.97) | Own endpoint |
| - | - | - |
| Payload upgrade | Required | Not required by this feature |
| Migration | Yes, and again for each new operation | None for the connection itself |
| Allowed fields | Through access rules | Fixed by each tool's inputs |
| Drafts only, Markdown bodies | Extra hook or custom tool | Built in |
| Photos | Existing ones only | Existing ones, or a tool that fetches an image URL (needs strict URL checks) |
| Revoke or switch keys | In the admin | Change the env var and redeploy |
| Code we maintain | Config, access rules, hooks | The endpoint, its tools and tests |

**Middle route:** the plugin with custom tools only (`mcp.tools`) and no generic collection tools. That keeps
admin-managed keys and gives us exact tools, but still needs the upgrade and the table.

**Photos on any route:** the owner uploads in the admin, which works from a phone browser, and Claude attaches
the photo by ID.

## Open unknowns

- **No live test.** claude.ai with a Bearer key against a real `/api/mcp` is supported by both sides' docs but
  untried here. Try it on a scratch deploy before building on it.
- Whether the hosting or DNS layer blocks Anthropic's servers.
- Whether a custom connector can be **added** in the mobile app.
- How well Claude writes valid Lexical JSON for long Lithuanian posts.
- What the upgrade from 3.81 to 3.97 changes in the schema and admin.
- When Payload v4 becomes stable. It would add OAuth, upload and version-restore tools, with a different key
  format, so keys and connectors would have to be set up again.
