import { Rpc } from "@opencode/plugin/rpc"

/**
 * Typed RPC contract shared by the server part and other clients.
 */
export const ServerIcon = Rpc.define({
  id: "server-icon",
  methods: {
    get: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: { icon: { type: "string" } },
        required: ["icon"],
        additionalProperties: false,
      },
    },
    set: {
      input: {
        type: "object",
        properties: { icon: { type: "string" } },
        required: ["icon"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { icon: { type: "string" } },
        required: ["icon"],
        additionalProperties: false,
      },
    },
    renameAll: {
      input: {
        type: "object",
        properties: { icon: { type: "string" } },
        required: ["icon"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { renamed: { type: "number" } },
        required: ["renamed"],
        additionalProperties: false,
      },
    },
    debug: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: { info: { type: "string" } },
        required: ["info"],
        additionalProperties: false,
      },
    },
    check: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: {
          total: { type: "number" },
          withIcon: { type: "number" },
          withoutIcon: { type: "number" },
        },
        required: ["total", "withIcon", "withoutIcon"],
        additionalProperties: false,
      },
    },
    listMissing: {
      input: {
        type: "object",
        properties: { icon: { type: "string" } },
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { items: { type: "string" } },
        required: ["items"],
        additionalProperties: false,
      },
    },
  },
  events: {},
})
