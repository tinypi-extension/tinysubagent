/**
 * Tool registration inside a Rex block. Herdr registration tests stay as they
 * are; this file only pins the new host's gate.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import tinysubagent from "../../index.ts";
import { supervisor } from "../../src/pane-host/index.ts";
import { TOOL_NAME } from "../../src/types.ts";

function stubApi() {
	const tools: { name?: string }[] = [];
	return {
		tools,
		api: {
			on() {},
			registerTool(tool: { name?: string }) {
				tools.push(tool);
			},
			sendMessage() {},
			getAllTools() {
				return [];
			},
		},
	};
}

function withEnv(env: Record<string, string | undefined>, run: () => void): void {
	const keys = ["REX_SESSION", "REX_BLOCK", "REX_SERVER", "HERDR_ENV", "HERDR_PANE_ID", "HERDR_SOCKET_PATH"];
	const saved = keys.map((key) => [key, process.env[key]] as const);
	for (const key of keys) delete process.env[key];
	for (const [key, value] of Object.entries(env)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	try {
		run();
	} finally {
		for (const [key, value] of saved) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
}

test("a Rex block registers the subagent tool", () => {
	const stub = stubApi();
	// A current Rex block exports REX_BLOCK; REX_SESSION is not part of it.
	withEnv({ REX_BLOCK: "block-full-1", REX_SERVER: "server-1" }, () => {
		tinysubagent(stub.api as never);
		assert.equal(supervisor.kind, "rex");
	});
	assert.deepEqual(
		stub.tools.map((tool) => tool.name),
		[TOOL_NAME],
	);
});

test("a Rex session without a block counts as a plain terminal", () => {
	const stub = stubApi();
	withEnv({ REX_SESSION: "sess-1" }, () => {
		tinysubagent(stub.api as never);
		// Neither host is detected, so there is no pane to split — and a plain
		// terminal supervises the child as a process instead.
		assert.equal(supervisor.kind, "plain");
	});
	assert.deepEqual(
		stub.tools.map((tool) => tool.name),
		[TOOL_NAME],
	);
});
