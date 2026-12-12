import * as path from "node:path";
import { glob } from "glob";
import Mocha from "mocha";

export async function run(testsRoot: string): Promise<void> {
  const mocha = new Mocha({ ui: "tdd", color: true });
  const files = await glob("**/**.test.js", { cwd: testsRoot });
  if (files.length === 0)
    throw new Error(`No test files found in ${testsRoot}`);
  files.forEach((file) => mocha.addFile(path.resolve(testsRoot, file)));

  await new Promise<void>((resolve, reject) => {
    mocha.run((failures) => {
      if (failures) reject(new Error(`${failures} test(s) failed`));
      else resolve();
    });
  });
}
