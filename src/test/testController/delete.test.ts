import * as assert from "node:assert";

import { randomUUID } from "node:crypto";
import * as path from "node:path";
import * as vscode from "vscode";
import type { ElixirLS } from "../../extension";
import { getActiveExtensionAsync, waitFor } from "../utils";

let extension: vscode.Extension<ElixirLS>;

function workspaceFolder(): vscode.WorkspaceFolder {
  const folder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(folder, "expected a workspace folder");
  return folder;
}

suite("Test controller: deletion", () => {
  vscode.window.showInformationMessage("Start test controller deletion tests.");

  suiteSetup(async () => {
    extension = await getActiveExtensionAsync();
  });

  test("removes a file item when its test file is deleted", async () => {
    const controller = extension.exports.testController;
    // ensure the file-system watcher is registered
    await controller.resolveHandler?.(undefined);

    const folderItem = controller.items.get(workspaceFolder().uri.toString());
    assert.ok(folderItem);

    // Linux may finish discovery before the workspace watcher starts.
    // Wait for a real event in the same directory before testing deletion.
    const probe = vscode.Uri.joinPath(
      workspaceFolder().uri,
      "test",
      randomUUID(),
    );
    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(workspaceFolder(), "test/*"),
    );
    let ready = false;
    const markReady = (uri: vscode.Uri) => {
      if (uri.toString() === probe.toString()) ready = true;
    };
    watcher.onDidCreate(markReady);
    watcher.onDidChange(markReady);
    try {
      for (let i = 0; i < 30 && !ready; i++) {
        await vscode.workspace.fs.writeFile(probe, Buffer.from(String(i)));
        await waitFor(() => ready, 250);
      }
      assert.ok(ready, "workspace watcher did not start");
    } finally {
      watcher.dispose();
      await vscode.workspace.fs.delete(probe);
    }

    const addedUri = vscode.Uri.file(
      path.join(
        workspaceFolder().uri.fsPath,
        "test",
        `${randomUUID()}_test.exs`,
      ),
    );

    try {
      await vscode.workspace.fs.writeFile(
        addedUri,
        Buffer.from("defmodule DeleteMeTest do\n  use ExUnit.Case\nend\n"),
      );

      assert.ok(
        await waitFor(
          () => folderItem.children.get(addedUri.toString()) !== undefined,
        ),
        "test file should appear under the workspace folder before deletion",
      );

      await vscode.workspace.fs.delete(addedUri);

      assert.ok(
        await waitFor(
          () => folderItem.children.get(addedUri.toString()) === undefined,
        ),
        "deleted test file item should be removed from the tree",
      );
    } finally {
      try {
        await vscode.workspace.fs.delete(addedUri);
      } catch {
        // already deleted
      }
    }
  }).timeout(60000);
});
