import { Plugin } from "@opencode/plugin"
import { ServerIcon } from "./rpc.js"

/**
 * Server part of the plugin.
 *
 * - Derives this machine's prefix from MACHINE_PREFIX or os.hostname().
 * - Prefixes every auto-generated session title with that prefix via the
 *   `title` hook (an auxiliary model call, never the main agent).
 * - Persists the prefix in ctx.storage under "serverIcon" so the GUI/TUI
 *   parts can read it, and exposes it through a typed RPC.
 * - Registers a `/servericon` command that changes the prefix at hot.
 */
export default Plugin.define({
  id: "server-icon",
  async setup(ctx) {
    // Priority: persisted icon (survives restarts) > MACHINE_PREFIX > default
    // emoji. Never fall back to the hostname: it is long and would push the
    // real title out of the sidebar.
    const saved = (await ctx.storage.get("serverIcon")) as { icon?: string } | null | undefined
    const fromEnv = process.env.MACHINE_PREFIX?.trim()
    let current = saved?.icon?.trim() || fromEnv || "🖥️"

    // Persist so the assignment survives OpenCode restarts.
    await ctx.storage.set("serverIcon", { icon: current })

    // Fallback: give the session a prefixed title immediately on the first
    // prompt. Some models/providers never return a generated title, so the
    // `http.response` hook below would have nothing to prefix. Setting the
    // title here guarantees every new session shows `💻 <prompt>` right away.
    // If OpenCode later generates a title, the HTTP hook prefixes that too.
    const promptRegistration = await ctx.session.hook("prompt", async (event) => {
      try {
        const currentSession = await ctx.session.get({ sessionID: event.sessionID })
        const text = (event.prompt?.text ?? "").trim().replace(/\s+/g, " ")
        if (text && (!currentSession?.data?.title || currentSession.data.title.trim() === "")) {
          await ctx.session.update({
            sessionID: event.sessionID,
            title: `${current} ${text.slice(0, 80)}`,
          })
        } else if (!text && (!currentSession?.data?.title || currentSession.data.title.trim() === "")) {
          await ctx.session.update({ sessionID: event.sessionID, title: `${current} Nueva sesión` })
        }
      } catch {
        // Best effort; never block prompt admission.
      }
    })

    // Prefix the RESULT of OpenCode's internal `title` model call.
    //
    // The `title` hook runs before the model call and its `result` is ignored
    // by the host (v2.5.1), so mutating it does not stick. Instead we use the
    // native HTTP response hook filtered to kind === "title" (documented).
    // We read the one-shot body, prefix the title text and return a new
    // Response. Only the emoji is added, never a machine name.
    const titleRegistration = await ctx.session.hook(
      "http.response",
      async (event) => {
        if (event.kind !== "title") return
        const raw = await event.response.text()

        // Providers stream the title as Server-Sent Events. The text arrives
        // in `response.output_text.delta` events; prefix the FIRST delta only
        // so the final title starts with the emoji and the rest is untouched.
        let done = false
        const patched = raw.replace(
          /("type":"response\.output_text\.delta"[\s\S]*?"delta":")([^"]*)/g,
          (_match, head: string, delta: string) => {
            if (done) return `${head}${delta}`
            done = true
            return `${head}${current} ${delta}`
          },
        )
        if (!done) return

        event.response = new Response(patched, {
          status: event.response.status,
          headers: { ...Object.fromEntries(event.response.headers) },
        })
      },
    )

    // Hot-change command. The real V2 command API registers via
    // ctx.command.transform's editor.add({ name, description, execute }).
    // The command writes the new value to storage and asks the session to
    // show a short confirmation as a user prompt response via a toast-like
    // synthetic message. We intentionally keep it simple and robust: the
    // execute callback only persists the value and logs it; the next title
    // generated already uses the new prefix.
    const commandRegistration = await ctx.command.transform((editor) => {
      editor.add({
        name: "servericon.set",
        description: "Set the per-server icon/prefix used in session titles",
        execute: async (input) => {
          // V2 commands receive { sessionID, prompt, delivery }. The new icon
          // is supplied as the prompt text, e.g. `/servericon.set 🟩 WIN5`.
          const text = (input.prompt?.text ?? "").trim()
          if (!text) return
          current = text
          await ctx.storage.set("serverIcon", { icon: current })
          console.log(`[server-icon] prefix changed to: ${current}`)
        },
      })
    })

    // Typed RPC so GUI/TUI parts can read and update the prefix live.
    const rpcRegistration = await ctx.rpc.register(ServerIcon, {
      get: async () => ({ icon: current }),
      set: async (input) => {
        const icon = (input as { icon: string }).icon
        current = icon.trim()
        await ctx.storage.set("serverIcon", { icon: current })
        return { icon: current }
      },
      // Prefix every existing session title that does not already start with
      // the given icon. Runs inside the server, so the emoji travels as a
      // JSON Unicode escape and never passes through a shell's codepage.
      debug: async () => {
        const page = await ctx.session.list({ directory: ctx.location.directory, limit: 5 })
        return { info: JSON.stringify(page).slice(0, 800) }
      },
      check: async () => {
        const page = await ctx.session.list({ limit: 100 })
        const sessions = (page?.data ?? []) as Array<{ title?: string }>
        const withIcon = sessions.filter((s) => s.title?.startsWith(current)).length
        return {
          total: sessions.length,
          withIcon,
          withoutIcon: sessions.length - withIcon,
        }
      },
      listMissing: async (input) => {
        const icon = (input as { icon?: string }).icon?.trim() || current
        const page = await ctx.session.list({ limit: 100 })
        const sessions = (page?.data ?? []) as Array<{ id: string; title?: string }>
        const items = sessions
          .filter((s) => !s.title?.startsWith(icon))
          .map((s) => `${s.id}=${encodeURIComponent(s.title ?? "<empty>")}`)
          .join(",")
        return { items }
      },
      renameAll: async (input) => {
        const icon = (input as { icon: string }).icon.trim()
        let renamed = 0
        // Do not filter by location: sessions live in many project directories.
        const page = await ctx.session.list({ limit: 100 })
        const sessions = (page?.data ?? []) as Array<{ id: string; title?: string }>
        for (const session of sessions) {
          const { id, title } = session
          if (!id) continue
          if (!title) {
            await ctx.session.update({ sessionID: id, title: `${icon} (sin título)` })
            renamed++
            continue
          }
          if (title.startsWith(icon) && !/^(\S+\s+){2}/.test(title)) continue
          // Remove any accumulated emoji/mojibake prefixes (up to 3 tokens),
          // then add exactly one correct emoji at the start.
          const clean = title.replace(/^(?:[^\p{ASCII}]\S*\s+){1,3}/u, "").trim()
          if (!clean) continue
          await ctx.session.update({ sessionID: id, title: `${icon} ${clean}` })
          renamed++
        }
        return { renamed }
      },
    })

    // Demo: show how the same plugin can call its own RPC after registration.
    // RPC methods with no arguments are still called with an empty object.
    const me = ctx.rpc(ServerIcon)
    await me.get({})

    return () => {
      void promptRegistration.dispose()
      void titleRegistration.dispose()
      void commandRegistration.dispose()
      rpcRegistration.dispose()
    }
  },
})
