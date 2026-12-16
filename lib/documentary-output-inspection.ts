import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";

import {
  lstat,
  readFile,
  realpath,
} from "node:fs/promises";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

import type {
  DocumentaryTechnicalInspection,
} from "./documentary-render-review";

const execute = promisify(execFile);

export const DOCUMENTARY_INSPECTION_POLICY =
  Object.freeze({
    width: 1920,
    height: 1080,
    fps: 30,
    frameCount: 3600,
    durationSeconds: 120,
    durationToleranceSeconds: 0.5,
    maximumBytes: 250 * 1024 * 1024,
    videoCodec: "h264",
    audioCodec: "aac",
    maximumProbeMilliseconds: 30000,
    maximumDecodeMilliseconds: 180000,
    independentTechnicalInspectionRequired: true,
    independentFactualReviewRequired: true,
    automaticPublicationEnabled: false,
  });

type ProbeStream = {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  nb_read_frames?: string;
};

type ProbeResult = {
  streams?: ProbeStream[];

  format?: {
    format_name?: string;
    duration?: string;
  };
};

function fingerprint(
  bytes: Uint8Array
): string {
  return createHash("sha256")
    .update(bytes)
    .digest("hex");
}

function parseFrameRate(
  value: string | undefined
): number {
  if (!value) {
    return NaN;
  }

  const parts = value.split("/");

  if (parts.length !== 2) {
    return NaN;
  }

  const numerator = Number(parts[0]);
  const denominator = Number(parts[1]);

  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0
  ) {
    return NaN;
  }

  return numerator / denominator;
}

export function validateDocumentaryProbe(
  value: unknown
) {
  const issues: string[] = [];

  const policy =
    DOCUMENTARY_INSPECTION_POLICY;

  if (
    typeof value !== "object" ||
    value === null
  ) {
    return {
      verified: false,
      issues: ["Invalid probe result."],
      durationSeconds: null,
      fps: null,
    };
  }

  const probe =
    value as ProbeResult;

  const streams =
    Array.isArray(probe.streams)
      ? probe.streams
      : [];

  const videos = streams.filter(
    stream =>
      stream.codec_type === "video"
  );

  const audios = streams.filter(
    stream =>
      stream.codec_type === "audio"
  );

  const video = videos[0];
  const audio = audios[0];

  const durationSeconds =
    Number(probe.format?.duration);

  const fps = parseFrameRate(
    video?.avg_frame_rate
  );

  const frameCount = Number(
    video?.nb_read_frames
  );

  if (
    videos.length !== 1 ||
    audios.length !== 1 ||
    streams.length !== 2
  ) {
    issues.push(
      "Expected exactly one video and one audio track."
    );
  }

  if (
    video?.codec_name !== policy.videoCodec ||
    audio?.codec_name !== policy.audioCodec
  ) {
    issues.push(
      "Unexpected documentary media codecs."
    );
  }

  if (
    video?.width !== policy.width ||
    video?.height !== policy.height
  ) {
    issues.push(
      "Documentary is not 1920 x 1080."
    );
  }

  if (
    !Number.isFinite(fps) ||
    Math.abs(fps - policy.fps) > 0.001
  ) {
    issues.push(
      "Documentary frame rate is invalid."
    );
  }

  if (
    frameCount !== policy.frameCount
  ) {
    issues.push(
      "Documentary frame count is invalid."
    );
  }

  if (
    !Number.isFinite(durationSeconds) ||
    Math.abs(
      durationSeconds -
      policy.durationSeconds
    ) >
      policy.durationToleranceSeconds
  ) {
    issues.push(
      "Documentary is not two minutes long."
    );
  }

  if (
    typeof probe.format?.format_name !==
      "string" ||
    !probe.format.format_name
      .split(",")
      .includes("mp4")
  ) {
    issues.push(
      "Invalid documentary video container."
    );
  }

  return {
    verified: issues.length === 0,
    issues,

    durationSeconds:
      Number.isFinite(durationSeconds)
        ? durationSeconds
        : null,

    fps:
      Number.isFinite(fps)
        ? fps
        : null,
  };
}

export async function inspectDocumentaryOutput(
  input: {
    path: string;
    identity: SeasonVideoIdentity;
  }
): Promise<
  | {
      verified: true;
      technical: DocumentaryTechnicalInspection;
      bytes: Buffer;
      issues: string[];
    }
  | {
      verified: false;
      technical: null;
      bytes: null;
      issues: string[];
    }
> {
  const blocked = (
    ...issues: string[]
  ) => ({
    verified: false as const,
    technical: null,
    bytes: null,
    issues,
  });

  if (
    !validSeasonVideoIdentity(
      input.identity
    )
  ) {
    return blocked(
      "Invalid documentary identity."
    );
  }

  try {
    const info =
      await lstat(input.path);

    if (
      !info.isFile() ||
      info.isSymbolicLink() ||
      info.size < 12 ||
      info.size >
        DOCUMENTARY_INSPECTION_POLICY
          .maximumBytes
    ) {
      return blocked(
        "Invalid documentary output file."
      );
    }

    const path =
      await realpath(input.path);

    const before =
      await readFile(path);

    if (
      before.length !== info.size ||
      before.toString("ascii", 4, 8) !==
        "ftyp" ||
      fingerprint(before) !==
        input.identity.videoFingerprint
    ) {
      return blocked(
        "Rendered video fingerprint mismatch."
      );
    }

    const { stdout } =
      await execute(
        "ffprobe",
        [
          "-v",
          "error",
          "-count_frames",
          "-show_streams",
          "-show_format",
          "-of",
          "json",
          path,
        ],
        {
          timeout:
            DOCUMENTARY_INSPECTION_POLICY
              .maximumProbeMilliseconds,

          maxBuffer:
            4 * 1024 * 1024,
        }
      );

    const probe =
      validateDocumentaryProbe(
        JSON.parse(stdout)
      );

    if (
      !probe.verified ||
      probe.durationSeconds === null ||
      probe.fps === null
    ) {
      return blocked(
        ...probe.issues
      );
    }

    // Independently decode the tracks to detect
    // damaged or unreadable media.

    await execute(
      "ffmpeg",
      [
        "-nostdin",
        "-v",
        "error",
        "-xerror",
        "-i",
        path,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0",
        "-f",
        "null",
        "-",
      ],
      {
        timeout:
          DOCUMENTARY_INSPECTION_POLICY
            .maximumDecodeMilliseconds,

        maxBuffer:
          4 * 1024 * 1024,
      }
    );

    const after =
      await readFile(path);

    if (
      after.length !== before.length ||
      fingerprint(after) !==
        input.identity.videoFingerprint
    ) {
      return blocked(
        "Documentary changed during inspection."
      );
    }

    return {
      verified: true,

      technical: {
        season:
          input.identity.season,

        revision:
          input.identity.revision,

        sourceFingerprint:
          input.identity.sourceFingerprint,

        videoFingerprint:
          input.identity.videoFingerprint,

        durationSeconds:
          probe.durationSeconds,

        width:
          DOCUMENTARY_INSPECTION_POLICY.width,

        height:
          DOCUMENTARY_INSPECTION_POLICY.height,

        fps: probe.fps,

        audioPresent: true,

        videoPresent: true,

        inspectedAt:
          new Date().toISOString(),
      },

      bytes: after,

      issues: [],
    };

  } catch {
    return blocked(
      "Independent media inspection failed."
    );
  }
}