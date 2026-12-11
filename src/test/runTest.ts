import * as path from "node:path";

import { runTests } from "@vscode/test-electron";

async function main(): Promise<void> {
  try {
    // The folder containing the Extension Manifest package.json
    // Passed to `--extensionDevelopmentPath`
    const extensionDevelopmentPath = path.resolve(__dirname, "../../");

    // Optional VS Code version to test against, e.g. the minimum supported
    // one from `engines.vscode`. Defaults to the latest stable release.
    const version = process.env.ELS_TEST_VSCODE_VERSION || undefined;

    const commonLaunchArgs =
      process.env.DISABLE_GPU === "1" ? ["--disable-gpu"] : [];
    if (process.env.ELS_TEST_USER_DATA_DIR) {
      commonLaunchArgs.push(
        `--user-data-dir=${process.env.ELS_TEST_USER_DATA_DIR}`,
      );
    }

    // single elixir file no workspace
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./noWorkspaceElixirFile"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(__dirname, "../../src/test-fixtures/elixir_script.exs"),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });

    // single non elixir file no workspace
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./noWorkspace"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(__dirname, "../../src/test-fixtures/non_elixir.txt"),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });

    // single folder no mix
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./singleFolderNoMix"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(__dirname, "../../src/test-fixtures/single_folder_no_mix"),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });

    // single folder mix
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./singleFolderMix"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(__dirname, "../../src/test-fixtures/single_folder_mix"),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });

    // test controller (fresh instance with no document opened so the language
    // client is not started until the test controller needs it)
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./testController"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(__dirname, "../../src/test-fixtures/single_folder_mix"),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });

    // multi root
    await runTests({
      extensionDevelopmentPath,
      version,
      extensionTestsPath: path.resolve(__dirname, "./multiRoot"),
      launchArgs: [
        ...commonLaunchArgs,
        path.resolve(
          __dirname,
          "../../src/test-fixtures/multi_root.code-workspace",
        ),
      ],
      extensionTestsEnv: {
        ELS_TEST: "1",
      },
    });
  } catch (err) {
    console.error(err);
    console.error("Failed to run tests");
    process.exit(1);
  }
}

main();
