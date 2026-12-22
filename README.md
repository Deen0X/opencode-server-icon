# opencode-server-icon

> Per-server emoji prefix in OpenCode V2 session titles — tell at a glance which server each session belongs to.

An **external OpenCode V2 plugin** that prepends a short emoji (e.g. `💻`, `🟩`, `🟦`) to the title of every new session on the server where it runs. When a single client connects to 4–5 OpenCode servers, the sidebar immediately shows which server each session came from.

No core patches: it uses only the public plugin API (`@opencode/plugin`), so it survives OpenCode updates.

## How it works

- The **server part** reads the server's emoji from persistent storage (survives restarts), falling back to `MACHINE_PREFIX` and then `🖥️`. It never uses the hostname (too long for the sidebar).
- On each new session it assigns a prefixed title via the `prompt` hook (reliable even when the model does not generate a title) and also prefixes the generated title via the `http.response` hook when the auxiliary title model returns one.
- The emoji lives **in the title**, so every client (Desktop, TUI, mobile, web) that connects to that server sees it — no client-side plugin needed for identification.
- The icon can be changed at runtime through the GUI menu **"Set server icon…"** or the RPC `server-icon.set`, and it is saved to persistent storage so it survives restarts.

## Install on a server

1. Copy this folder (or the `server-icon/` directory) to `~/.config/opencode/plugins/server-icon/` on the server (Windows: `C:\Users\<user>\.config\opencode\plugins\server-icon\`).

2. Add to `~/.config/opencode/opencode.json(c)`:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": ["./plugins/server-icon"]
   }
   ```

3. Optionally set the initial emoji in the server environment (persistent `set` overrides this on subsequent runs):

   ```dotenv
   MACHINE_PREFIX=🟩
   ```

   Use **only an emoji**, no machine name. Restart the OpenCode service/container for the env var to take effect. If unset, the default is `🖥️`.

4. Verify:

   ```sh
   opencode plugin list
   opencode api post /api/rpc/server-icon/get -d '{"input":{}}'
   # -> {"output":{"icon":"🟩"}}
   ```

5. Create a new session and send a prompt. Its title should start with `🟩 `. Existing sessions are not renamed automatically; you can call RPC `server-icon.renameAll` with `{"input":{"icon":"\ud83d\udcbb"}}` to prefix them.

## Install on Desktop / TUI (optional)

The package also exports `./tui` and `./gui-experimental`:

- Desktop: Settings › Extensions › Plugins → enable **Server Icon** (capabilities: `network`, `server-rpc`). Provides the **"Set server icon…"** menu item on `server.row` and the `/servericon` command.
- TUI: `/servericon` help command. The TUI does not prepend its own emoji, so it never duplicates or mismatches the server's icon.

With `"plugins": ["./plugins/server-icon"]` in global `opencode.json(c)`, a single entry loads all parts.

## Package layout

```
├── package.json              # exports: ., ./tui, ./gui-experimental, ./rpc
├── src/
│   ├── index.ts              # server part: storage, hooks, command, RPC
│   ├── rpc.ts                # typed Rpc.define contract
│   ├── tui.tsx               # TUI help command
│   └── gui/
│       ├── plugin.toml       # Desktop manifest (contract 1.22)
│       ├── init.ts           # menu, command, dialog
│       └── tsconfig.json
├── install.sh                # server-only installer: bash install.sh <EMOJI>
└── README.md
```

## Limitations

1. The sidebar's native session row cannot display two real icons side by side without patching the core; this plugin uses a textual emoji prefix in the title instead.
2. TUI `context.ui.tabs` only supports `open/focus/move/close` — no icons can be injected into tab labels. Desktop `AddTitlebarItem` is global, not per tab.
3. `Sessions.SetOwner(..., { icon })` is documented as "stored for future support"; only `badge` renders today, and it always appends to the **end** of the title, which is why this plugin does not use it for the prefix.
4. Desktop GUI plugin API is experimental (contract `1.22`) and may change; the server-side title prefix is the resilient layer.
5. Plugin storage is per OpenCode data directory. Each server keeps its own emoji.

## Suggested upstream feature

> Allow assigning an icon per server when adding a server (emoji now, SVG icon later), and show the server icon next to the project icon in the session list and top tabs.
>
> Today's workaround: a server-side plugin prefixes each session title with an emoji via plugin hooks.
