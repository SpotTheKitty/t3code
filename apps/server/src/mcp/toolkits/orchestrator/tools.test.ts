import { expect, it } from "@effect/vitest";
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import { Tool } from "effect/ai";

import { OrchestratorToolkit } from "./tools.ts";

// Oversized page sizes clamp on decode, so the schema has no `maximum`; Codex also drops
// bounds from its TypeScript view. The description is the only place a model sees a limit.
it("states t3_thread_read page size limits in the parameter descriptions", () => {
  const schema = Tool.getJsonSchema(OrchestratorToolkit.tools.t3_thread_read) as {
    readonly properties: Readonly<Record<string, { readonly description?: string }>>;
  };
  const limits = { limit: "100", runLimit: "50", maxCharsPerItem: "50000" };
  for (const [name, maximum] of Object.entries(limits)) {
    expect(schema.properties[name]?.description, name).toContain(maximum);
  }
});

it("refuses a t3_thread_update whose fields do not fit its action", () => {
  const decode = Schema.decodeUnknownExit(
    OrchestratorToolkit.tools.t3_thread_update.parametersSchema,
  );
  expect(Exit.isFailure(decode({ action: "rename" }))).toBe(true);
  expect(Exit.isFailure(decode({ action: "regenerate_title", title: "New" }))).toBe(true);
  expect(Exit.isSuccess(decode({ action: "rename", title: "New", environmentId: undefined }))).toBe(
    true,
  );
});

it("exposes cached usage windows for empty, supported, and unsupported providers", () => {
  const tool = OrchestratorToolkit.tools.t3_usage_limits;
  const decode = Schema.decodeUnknownExit(tool.successSchema);
  const window = {
    id: "gemini-4-argon-weekly",
    kind: "weekly",
    label: "Argon weekly",
    usedPercent: 100,
    resetsAt: "2026-11-13T20:00:00.000Z",
  };
  expect(Exit.isSuccess(decode({ providers: [] }))).toBe(true);
  expect(
    Exit.isSuccess(
      decode({ providers: [{ providerInstanceId: "antigravity", windows: [window] }] }),
    ),
  ).toBe(true);
  expect(
    Exit.isSuccess(
      decode({
        providers: [
          {
            providerInstanceId: "unsupported-provider",
            windows: [],
            unavailable: { reason: "unsupported" },
          },
        ],
      }),
    ),
  ).toBe(true);
});
