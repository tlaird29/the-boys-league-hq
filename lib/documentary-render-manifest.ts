
export type DocumentaryRenderScene = {
  image: string;
  durationSeconds: number;
};

export type DocumentaryRenderManifest = {
  season: number;
  revision: number;
  sourceFingerprint: string;
  narration: string;
  scenes: DocumentaryRenderScene[];
};

export const DOCUMENTARY_RENDER_POLICY =
  Object.freeze({
    durationSeconds: 120,
    minimumScenes: 5,
    maximumScenes: 10,
    minimumNarrationSeconds: 105,
    maximumNarrationSeconds: 120,
    width: 1920,
    height: 1080,
    fps: 30,
    outputFormat: "mp4",
    commissionerApprovalRequired: true,
    separateScriptApprovalRequired: false,
    automaticPublicationEnabled: false,
  });

export function validDocumentaryAssetName(
  filename: string,
  extensions: readonly string[]
): boolean {
  return (
    typeof filename === "string" &&
    filename.length <= 150 &&
    /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(
      filename
    ) &&
    !filename.includes("..") &&
    extensions.some(
      extension =>
        filename.toLowerCase().endsWith(extension)
    )
  );
}

export function validateDocumentaryRenderManifest(
  manifest: DocumentaryRenderManifest
): string[] {
  const errors: string[] = [];

  if (
    !Number.isInteger(manifest.season) ||
    manifest.season < 2020 ||
    manifest.season > 2100
  ) {
    errors.push("Invalid season.");
  }

  if (
    !Number.isInteger(manifest.revision) ||
    manifest.revision < 1
  ) {
    errors.push("Invalid revision.");
  }

  if (
    !/^[a-f0-9]{64}$/.test(
      manifest.sourceFingerprint
    )
  ) {
    errors.push("Invalid source fingerprint.");
  }

  if (
    !validDocumentaryAssetName(
      manifest.narration,
      [".wav", ".mp3", ".m4a", ".aac"]
    )
  ) {
    errors.push("Invalid narration filename.");
  }

  if (
    !Array.isArray(manifest.scenes) ||
    manifest.scenes.length < 5 ||
    manifest.scenes.length > 10
  ) {
    errors.push("Invalid scene count.");
    return errors;
  }

  let totalDuration = 0;

  for (const scene of manifest.scenes) {

    if (
      !validDocumentaryAssetName(
        scene.image,
        [".png", ".jpg", ".jpeg"]
      )
    ) {
      errors.push("Invalid scene image.");
    }

    if (
      !Number.isInteger(scene.durationSeconds) ||
      scene.durationSeconds < 5 ||
      scene.durationSeconds > 45
    ) {
      errors.push("Invalid scene duration.");
    }

    totalDuration += scene.durationSeconds;
  }

  if (totalDuration !== 120) {
    errors.push(
      "Scene durations must total 120 seconds."
    );
  }

  return errors;
}
