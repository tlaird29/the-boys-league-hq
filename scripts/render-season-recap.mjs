
import {
  readFile,
  mkdir,
  mkdtemp,
  rm,
  stat,
  rename,
} from "node:fs/promises";

import {
  createReadStream,
} from "node:fs";

import {
  createHash,
} from "node:crypto";

import {
  resolve,
  dirname,
  extname,
  relative,
  isAbsolute,
  join,
} from "node:path";

import {
  tmpdir,
} from "node:os";

import {
  execFile,
} from "node:child_process";

import {
  promisify,
} from "node:util";

const execute = promisify(execFile);

async function run(command, args) {
  return execute(command, args, {
    timeout: 300000,
    maxBuffer: 8 * 1024 * 1024,
  });
}

async function probe(path) {
  const { stdout } = await run(
    "ffprobe",
    [
      "-v", "error",
      "-show_streams",
      "-show_format",
      "-of", "json",
      path,
    ]
  );

  return JSON.parse(stdout);
}

function assetPath(root, filename) {
  if (
    typeof filename !== "string" ||
    !filename.trim()
  ) {
    throw new Error("Invalid asset path.");
  }

  const path = resolve(root, filename);
  const difference = relative(root, path);

  if (
    difference === ".." ||
    difference.startsWith("../") ||
    difference.startsWith("..\\") ||
    isAbsolute(difference)
  ) {
    throw new Error(
      "Asset must remain inside manifest directory."
    );
  }

  return path;
}

async function fingerprint(path) {
  const hash = createHash("sha256");

  for await (
    const chunk of createReadStream(path)
  ) {
    hash.update(chunk);
  }

  return hash.digest("hex");
}

async function main() {
  const manifestArgument = process.argv[2];
  const outputArgument = process.argv[3];

  if (!manifestArgument || !outputArgument) {
    throw new Error(
      "Usage: node scripts/render-season-recap.mjs manifest.json output.mp4"
    );
  }

  const manifestPath = resolve(
    manifestArgument
  );

  const root = dirname(manifestPath);

  const output = resolve(outputArgument);

  if (
    extname(output).toLowerCase() !== ".mp4"
  ) {
    throw new Error("Output must be MP4.");
  }

  const manifest = JSON.parse(
    await readFile(manifestPath, "utf8")
  );

  if (
    !Number.isInteger(manifest.season) ||
    manifest.season < 2020 ||
    manifest.season > 2100 ||
    !Number.isInteger(manifest.revision) ||
    manifest.revision < 1 ||
    !/^[a-f0-9]{64}$/.test(
      manifest.sourceFingerprint
    ) ||
    !Array.isArray(manifest.scenes) ||
    manifest.scenes.length < 5 ||
    manifest.scenes.length > 10
  ) {
    throw new Error(
      "Invalid season recap manifest."
    );
  }

  const duration = manifest.scenes.reduce(
    (sum, scene) => {
      if (
        !Number.isInteger(
          scene.durationSeconds
        ) ||
        scene.durationSeconds < 5 ||
        scene.durationSeconds > 45
      ) {
        throw new Error(
          "Invalid scene duration."
        );
      }

      return sum + scene.durationSeconds;
    },
    0
  );

  if (duration !== 120) {
    throw new Error(
      "Scene durations must total 120 seconds."
    );
  }

  const narration = assetPath(
    root,
    manifest.narration
  );

  const audioInfo = await probe(narration);

  const audioDuration = Number(
    audioInfo.format?.duration
  );

  if (
    !audioInfo.streams?.some(
      stream => stream.codec_type === "audio"
    ) ||
    !Number.isFinite(audioDuration) ||
    audioDuration < 105 ||
    audioDuration > 120
  ) {
    throw new Error(
      "Narration must contain 105–120 seconds of audio."
    );
  }

  const workspace = await mkdtemp(
    join(tmpdir(), "boys-recap-")
  );

  try {
    const segments = [];

    for (
      let i = 0;
      i < manifest.scenes.length;
      i++
    ) {
      const scene = manifest.scenes[i];

      const image = assetPath(
        root,
        scene.image
      );

      if (
        ![".png", ".jpg", ".jpeg"].includes(
          extname(image).toLowerCase()
        )
      ) {
        throw new Error(
          "Scene image must be PNG or JPEG."
        );
      }

      const segment = join(
        workspace,
        `scene-${i}.mp4`
      );

      await run("ffmpeg", [
        "-hide_banner",
        "-loglevel", "error",
        "-y",
        "-loop", "1",
        "-framerate", "30",
        "-i", image,
        "-t", String(scene.durationSeconds),
        "-vf",
        "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p",
        "-an",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "20",
        "-r", "30",
        segment,
      ]);

      segments.push(segment);
    }

    const args = [
      "-hide_banner",
      "-loglevel", "error",
      "-y",
    ];

    for (const segment of segments) {
      args.push("-i", segment);
    }

    args.push("-i", narration);

    const inputs = segments
      .map((_, i) => `[${i}:v]`)
      .join("");

    const temporaryOutput = join(
      workspace,
      "finished.mp4"
    );

    args.push(
      "-filter_complex",
      `${inputs}concat=n=${segments.length}:v=1:a=0[v]`,
      "-map", "[v]",
      "-map", `${segments.length}:a:0`,
      "-af", "apad",
      "-t", "120",
      "-c:v", "libx264",
      "-preset", "fast",
      "-crf", "20",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "192k",
      "-movflags", "+faststart",
      temporaryOutput
    );

    await run("ffmpeg", args);

    const inspection = await probe(
      temporaryOutput
    );

    const video = inspection.streams.find(
      stream => stream.codec_type === "video"
    );

    const audio = inspection.streams.find(
      stream => stream.codec_type === "audio"
    );

    const actualDuration = Number(
      inspection.format.duration
    );

    if (
      !video ||
      !audio ||
      video.width !== 1920 ||
      video.height !== 1080 ||
      !Number.isFinite(actualDuration) ||
      Math.abs(actualDuration - 120) > 0.5
    ) {
      throw new Error(
        "Rendered video failed technical inspection."
      );
    }

    await mkdir(dirname(output), {
      recursive: true,
    });

    await rename(temporaryOutput, output);

    const file = await stat(output);

    console.log(JSON.stringify({
      status: "rendered",
      season: manifest.season,
      revision: manifest.revision,
      sourceFingerprint:
        manifest.sourceFingerprint,
      videoFingerprint:
        await fingerprint(output),
      durationSeconds: actualDuration,
      width: video.width,
      height: video.height,
      audioPresent: true,
      videoPresent: true,
      sizeBytes: file.size,
      factualReviewPassed: false,
      commissionerApprovalRequired: true,
      published: false,
    }, null, 2));

  } finally {
    await rm(workspace, {
      recursive: true,
      force: true,
    });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
