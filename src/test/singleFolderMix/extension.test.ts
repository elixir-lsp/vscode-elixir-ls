import * as assert from "node:assert";

import * as path from "node:path";
// You can import and use all API from the 'vscode' module
// as well as import your extension to test it
import * as vscode from "vscode";
import type { RunTestArgs } from "../../commands/runTest";
import type { ElixirLS } from "../../extension";
import { WorkspaceMode } from "../../project";
import {
  fixtureSettingsCleanup,
  getExtension,
  waitForLanguageClientManagerUpdate,
} from "../utils";

// biome-ignore lint/suspicious/noExplicitAny: DAP event payloads are untyped
type ExUnitEvent = Record<string, any>;

let extension: vscode.Extension<ElixirLS>;
const fixturesPath = path.resolve(__dirname, "../../../src/test-fixtures");

suite("Single folder mix tests", () => {
  vscode.window.showInformationMessage(
    "Start single folder mix project tests.",
  );

  suiteSetup(async () => {
    extension = getExtension();
  });

  test("extension detects mix.exs and activates", async () => {
    assert.ok(extension.isActive);
    assert.equal(
      extension.exports.workspaceTracker.mode,
      WorkspaceMode.SINGLE_FOLDER,
    );
    assert.ok(!extension.exports.languageClientManager.defaultClient);
    // TODO start client?
    assert.equal(extension.exports.languageClientManager.clients.size, 0);
  }).timeout(30000);

  test("extension starts client on file open", async () => {
    const fileUri = vscode.Uri.file(
      path.join(
        fixturesPath,
        "single_folder_mix",
        "lib",
        "single_folder_mix.ex",
      ),
    );

    await waitForLanguageClientManagerUpdate(extension, async () => {
      const document = await vscode.workspace.openTextDocument(fileUri);
      await vscode.window.showTextDocument(document);
    });

    assert.ok(!extension.exports.languageClientManager.defaultClient);
    assert.equal(extension.exports.languageClientManager.clients.size, 1);
  }).timeout(30000);

  test("requests from untitled: docs go to first workspace client", async () => {
    const sampleFileUri = vscode.Uri.parse("untitled:sample.exs");
    assert.equal(
      extension.exports.languageClientManager.getClientByUri(sampleFileUri),
      extension.exports.languageClientManager.clients.get(
        vscode.workspace.workspaceFolders?.[0].uri.toString() ?? "",
      ),
    );
  });

  test("requests from workspace file: docs go to first workspace client", async () => {
    const fileUri = vscode.Uri.file(
      path.join(
        fixturesPath,
        "single_folder_mix",
        "lib",
        "single_folder_mix.ex",
      ),
    );
    assert.equal(
      extension.exports.languageClientManager.getClientByUri(fileUri),
      extension.exports.languageClientManager.clients.get(
        vscode.workspace.workspaceFolders?.[0].uri.toString() ?? "",
      ),
    );
  });

  test("requests from non workspace file: docs go to first workspace client", async () => {
    const fileUri = vscode.Uri.file(path.join(fixturesPath, "elixir_file.ex"));
    assert.equal(
      extension.exports.languageClientManager.getClientByUri(fileUri),
      extension.exports.languageClientManager.clients.get(
        vscode.workspace.workspaceFolders?.[0].uri.toString() ?? "",
      ),
    );
  });

  // Inlay hints against the real server: every documented setting is
  // registered with the server's default, each kind can be turned off on its
  // own, and labels land in front of the right text on a line with a Unicode
  // identifier.
  test("inlay hints and semantic tokens are opt-in and toggle independently", async () => {
    const config = () => vscode.workspace.getConfiguration("elixirLS");
    const defaults: [string, unknown][] = [
      ["inlayHints.enabled", false],
      ["semanticTokens.enabled", false],
      ["inlayHints.variableTypes.enabled", true],
      ["inlayHints.variableTypes.showOnlyBindings", true],
      ["inlayHints.variableTypes.maxLength", 60],
      ["inlayHints.variableTypes.minimumTrust", "bestEffort"],
      ["inlayHints.parameterNames.enabled", false],
    ];
    for (const [key, value] of defaults) {
      assert.strictEqual(
        config().inspect(key)?.defaultValue,
        value,
        `default of elixirLS.${key}`,
      );
    }

    const fileUri = vscode.Uri.file(
      path.join(fixturesPath, "single_folder_mix", "lib", "inlay_hints.ex"),
    );
    const document = await vscode.workspace.openTextDocument(fileUri);
    await vscode.window.showTextDocument(document);
    const range = new vscode.Range(0, 0, document.lineCount, 0);

    // label → the text the hint is inserted in front of
    const hints = async () => {
      const result = await vscode.commands.executeCommand<vscode.InlayHint[]>(
        "vscode.executeInlayHintProvider",
        fileUri,
        range,
      );
      return (result ?? []).map((hint) => {
        const label =
          typeof hint.label === "string"
            ? hint.label
            : hint.label.map((part) => part.value).join("");
        const rest = document
          .lineAt(hint.position.line)
          .text.slice(hint.position.character);
        return `${label.trim()}|${rest}`;
      });
    };

    const until = async (
      what: string,
      predicate: (found: string[]) => boolean,
    ) => {
      let found: string[] = [];
      for (let attempt = 0; attempt < 120; attempt++) {
        found = await hints();
        if (predicate(found)) {
          return found;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      assert.fail(`${what}; last hints: ${JSON.stringify(found)}`);
    };

    const isType = (hint: string) => hint.startsWith(":");
    const isParam = (hint: string) => !isType(hint);
    const set = (key: string, value: unknown) =>
      config().update(key, value, vscode.ConfigurationTarget.Workspace);

    const hasTokens = async () => {
      const result =
        await vscode.commands.executeCommand<vscode.SemanticTokens>(
          "vscode.provideDocumentSemanticTokens",
          fileUri,
        );
      return Boolean(result?.data.length);
    };
    const tokens = "semanticTokens.enabled";
    const enabled = "inlayHints.enabled";
    const originalTokens = config().inspect(tokens)?.workspaceValue;
    const originalEnabled = config().inspect(enabled)?.workspaceValue;
    const types = "inlayHints.variableTypes.enabled";
    const params = "inlayHints.parameterNames.enabled";
    const originalTypes = config().inspect(types)?.workspaceValue;
    const originalParams = config().inspect(params)?.workspaceValue;
    const cleanup = fixtureSettingsCleanup(
      path.join(fixturesPath, "single_folder_mix"),
    );

    try {
      assert.deepStrictEqual(await hints(), []);
      assert.strictEqual(await hasTokens(), false);
      await set(enabled, true);
      await until(
        "variable types only after opting in",
        (found) => found.some(isType) && !found.some(isParam),
      );
      assert.strictEqual(await hasTokens(), false);
      await set(tokens, true);
      for (let i = 0; i < 60 && !(await hasTokens()); i++) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      assert.ok(await hasTokens(), "expected semantic tokens after opting in");
      await set(params, true);
      const all = await until(
        "both kinds enabled",
        (found) => found.some(isType) && found.some(isParam),
      );
      assert.ok(
        all.includes(": integer()| = byte_size(input)"),
        all.join("\n"),
      );
      assert.ok(all.includes("left:|थि, 2)"), all.join("\n"));
      assert.ok(all.includes("right:|2)"), all.join("\n"));

      await set(types, false);
      await until(
        "variable types off, parameter names still shown",
        (found) => !found.some(isType) && found.some(isParam),
      );
      await set(types, true);
      await set(params, false);
      await until(
        "parameter names off, variable types still shown",
        (found) => found.some(isType) && !found.some(isParam),
      );
      await set(enabled, false);
      await until("hints disabled", (found) => found.length === 0);
      assert.ok(await hasTokens(), "tokens should remain enabled");
      await set(tokens, false);
      assert.strictEqual(await hasTokens(), false);
    } finally {
      await set(tokens, originalTokens);
      await set(enabled, originalEnabled);
      await set(params, originalParams);
      await set(types, originalTypes);
      cleanup();
    }
  }).timeout(180000);

  // Launches the fixture project's ExUnit suite through the debug adapter (the
  // same path the Test Explorer uses) and asserts the test lifecycle events
  // emitted by ElixirLS.DebugAdapter.ExUnitFormatter are received over DAP.
  test("runs ExUnit tests and receives test events", async () => {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(workspaceFolder, "expected a workspace folder");
    const projectDir = workspaceFolder.uri.fsPath;

    const testFileUri = vscode.Uri.file(
      path.join(projectDir, "test", "single_folder_mix_test.exs"),
    );

    // Use the activated instance. Importing the tracker here can load a
    // second module when Windows drive-letter casing differs.
    const { testRunner } = extension.exports;
    assert.ok(testRunner);
    const { runTest, onOutput } = testRunner;

    // Collect the ex_unit notifications streamed over DAP.
    const events: ExUnitEvent[] = [];
    const listener = onOutput((output) => {
      if (output.output.body.category === "ex_unit") {
        events.push(output.output.body.data as ExUnitEvent);
      }
    });

    // A throwaway controller/run for runTest to report results into, plus a test
    // item it can resolve for the fixture's "greets the world" test.
    const controller = vscode.tests.createTestController(
      "elixirLSTestEvents",
      "Test events",
    );
    const run = controller.createTestRun(new vscode.TestRunRequest());
    const greetsItem = controller.createTestItem(
      "greets the world",
      "greets the world",
      testFileUri,
    );

    const args: RunTestArgs = {
      cwd: projectDir,
      filePath: "test/single_folder_mix_test.exs",
      workspaceFolder,
      getTest: (_file, _module, _describe, name) =>
        name === "greets the world" ? greetsItem : undefined,
    };

    try {
      // debug = false → runs `mix test` without interpretation
      await runTest(run, args, false);
    } finally {
      listener.dispose();
      run.end();
      controller.dispose();
    }

    const byEvent = (name: string) =>
      events.filter((e) => e.event === name).map((e) => e.name);

    assert.ok(
      byEvent("test_started").includes("greets the world"),
      `expected a test_started for "greets the world"; got ${JSON.stringify(events)}`,
    );
    assert.ok(
      byEvent("test_passed").includes("greets the world"),
      `expected a test_passed for "greets the world"; got ${JSON.stringify(events)}`,
    );
  }).timeout(180000);
});
