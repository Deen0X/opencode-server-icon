import { Plugin } from "@opencode/plugin/tui"

/**
 * TUI part of the plugin.
 *
 * The per-server emoji is added to the session TITLE by the server part, so
 * the TUI does not prepend anything locally. A local/global emoji here would
 * be wrong with multiple servers (it would show the same icon for all of them
 * and duplicate the one already in the title). We just register a help command.
 */
export default Plugin.define({
  id: "server-icon.tui",
  setup(context) {
    context.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "servericon.help",
          title: "Server Icon: how it works",
          group: "Server Icon",
          palette: true,
          slash: { name: "servericon" },
          run: () =>
            context.ui.toast.show({
              title: "Server Icon",
              message: "Each server adds its own emoji to new session titles via MACHINE_PREFIX.",
              variant: "info",
            }),
        },
      ],
    }))
  },
})
