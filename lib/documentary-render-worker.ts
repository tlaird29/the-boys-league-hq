
import "server-only";

import {
  execFile,
} from "node:child_process";

import {
  promisify,
} from "node:util";

import {
  createHash,
} from "node:crypto";

import {
  createReadStream,
} from "node:fs";

import {
  lstat,
  readFile,
  realpath,
} from "node:fs/promises";

import {
  dirname,
  join,
  resolve,
} from "node:path";

import {
  prepareDocumentaryRenderPackage,
  type DocumentaryRenderPackage,
} from "./documentary-render-package";

import {
  getHistoricalExecutionAccess,
  type HistoricalFinaleExecutionClaim,
} from "./historical-finale-execution-store";

const execute = promisify(execFile);

export const DOCUMENTARY_WORKER_POLICY =
  Object.freeze({
    productionEnabled: false,
    maximumRuntimeMilliseconds: 780000,
    maximumAutomaticSpendingCents: 0,
    automaticPublicationEnabled: false,
  });

async function fileFingerprint(
  path: string
): Promise<string> {
  const hash = createHash("sha256");

  for await (
    const chunk of createReadStream(path)
  ) {
    hash.update(chunk);
  }

  return hash.digest("hex");
}

export async function runDocumentaryRenderWorker(
  input: {
    package: DocumentaryRenderPackage;
    claim: HistoricalFinaleExecutionClaim;
    manifestPath: string;
    outputPath: string;
  }
) {
  const prepared =
    prepareDocumentaryRenderPackage(
      input.package
    );

  const blocked = (reason: string) => ({
    status: "blocked" as const,
    reason,
    result: null,
    renderingPerformed: false,
    amountSpentCents: 0,
    published: false,
  });

  if (
    !DOCUMENTARY_WORKER_POLICY.productionEnabled ||
    process.env.DOCUMENTARY_RENDER_WORKER !==
      "enabled" ||
    !getHistoricalExecutionAccess(
      input.package.identity
    ).executionAllowed
  ) {
    return blocked(
      "Documentary production authorization is required."
    );
  }

  if (
    !prepared.readyForRendering ||
    prepared.executionKey !==
      input.claim.executionKey ||
    input.claim.identity.action !==
      "produce-documentary" ||
    input.claim.identity.season !==
      input.package.identity.season ||
    input.claim.identity.inputRevision !==
      input.package.identity.inputRevision
  ) {
    return blocked(
      "Production package and execution claim do not match."
    );
  }

  let rendererStarted = false;

  try {
    const manifestPath =
      await realpath(input.manifestPath);

    const root = dirname(manifestPath);

    const actualManifest = JSON.parse(
      await readFile(manifestPath, "utf8")
    );

    if (
      JSON.stringify(actualManifest) !==
      JSON.stringify(input.package.manifest)
    ) {
      return blocked(
        "Render manifest does not match verified package."
      );
    }

    for (const asset of input.package.assets) {
      const path = join(root, asset.filename);
      const info = await lstat(path);

      if (
        !info.isFile() ||
        info.isSymbolicLink() ||
        info.size !== asset.sizeBytes ||
        await fileFingerprint(path) !==
          asset.sha256
      ) {
        return blocked(
          "Render asset verification failed."
        );
      }
    }

    const outputPath = resolve(
      input.outputPath
    );

    if (
      dirname(outputPath) !== root ||
      !outputPath.endsWith(".mp4")
    ) {
      return blocked(
        "Output must remain in the production workspace."
      );
    }

    try {
      await lstat(outputPath);

      return blocked(
        "An output already exists; reconciliation required."
      );
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException)
          .code !== "ENOENT"
      ) {
        return blocked(
          "Output path could not be verified."
        );
      }
    }

    rendererStarted = true;

    const { stdout } = await execute(
      process.execPath,
      [
        resolve(
          process.cwd(),
          "scripts/render-season-recap.mjs"
        ),
        manifestPath,
        outputPath,
      ],
      {
        timeout:
          DOCUMENTARY_WORKER_POLICY
            .maximumRuntimeMilliseconds,
        maxBuffer: 8 * 1024 * 1024,
      }
    );

    const result = JSON.parse(stdout);

    if (
      result.status !== "rendered" ||
      result.season !==
        input.package.manifest.season ||
      result.revision !==
        input.package.manifest.revision ||
      result.sourceFingerprint !==
        input.package.manifest.sourceFingerprint ||
      result.videoFingerprint !==
        await fileFingerprint(outputPath) ||
      result.published !== false
    ) {
      throw new Error(
        "Renderer output verification failed."
      );
    }

    return {
      status: "rendered" as const,
      reason:
        "Rendered asset requires independent inspection.",
      result,
      renderingPerformed: true,
      amountSpentCents: 0,
      published: false,
    };

  } catch {
    return {
      status: "uncertain" as const,
      reason:
        "Production requires reconciliation before retry.",
      result: null,
      renderingPerformed: rendererStarted,
      amountSpentCents: 0,
      published: false,
    };
  }
}
