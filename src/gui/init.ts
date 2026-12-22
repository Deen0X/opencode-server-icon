import plugin from "@opencode/plugin"
import ui from "@opencode/ui"

/**
 * Desktop GUI part of the plugin.
 *
 * - Adds "Set server icon…" to the server.row menu and to the command palette.
 *   It writes the emoji to the SERVER part via RPC, so each server keeps its own
 *   prefix in its own process/titles.
 *
 * NOTE: there is deliberately NO global header/titlebar badge. A global badge
 * would show the same emoji for every connected server and "jump" whenever any
 * server's icon changes. The per-server identification lives in each session
 * TITLE (prefix added server-side), which is what actually distinguishes the
 * rows in the sidebar.
 */
export default plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server")
  const Store = ctx.GetService("Store")
  const Dialog = ctx.GetService("Dialog")

  const icon = Store.Value<string>("server-icons", "🖥️")

  async function setIcon(value: string) {
    const next = value.trim()
    if (!next) return
    icon.Set(next)
    // Best-effort: push to the server part so new titles use it.
    try {
      const res = await Server.RpcAsync("server-icon", "set", { icon: next })
      if (!res.ok) console.warn("[server-icon] RPC set failed", res.error)
    } catch (err) {
      console.warn("[server-icon] RPC set unavailable", err)
    }
  }

  // Best-effort hydrate from the server part at startup.
  task.spawn(async () => {
    try {
      const res = await Server.RpcAsync("server-icon", "get", {})
      if (res.ok && res.json && typeof res.json.icon === "string") {
        icon.Set(res.json.icon)
      }
    } catch {
      // Server part not loaded; keep locally stored icon.
    }
  })

  // Menu action when adding/editing a server.
  ctx.AddMenuItem({
    id: "set-icon",
    menu: "server.row",
    title: "Set server icon…",
    run: async () => {
      const typed = await Dialog.PromptAsync({ title: "Server icon", message: "Emoji" })
      if (typed) await setIcon(typed)
    },
  })

  // Command palette / slash command.
  ctx.AddCommand({
    id: "servericon.set",
    title: "Server Icon: set emoji",
    slash: { name: "servericon" },
    run: async () => {
      const typed = await Dialog.PromptAsync({ title: "Server Icon", message: "Emoji" })
      if (typed) await setIcon(typed)
    },
  })
})
