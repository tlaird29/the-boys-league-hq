import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  createPublishedDocumentarySignedUrl,
  getPublishedDocumentaryReadiness,
} from "../../../../../lib/published-documentary-service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 30;

const HEADERS = {
  "Cache-Control":
    "private, no-store, max-age=0",

  "Referrer-Policy":
    "no-referrer",

  "X-Content-Type-Options":
    "nosniff",

  "Vary":
    "Cookie",
};

type RouteContext = {
  params: Promise<{
    year: string;
  }>;
};

function unavailable() {
  return NextResponse.json(
    {
      error:
        "Documentary unavailable.",
    },
    {
      status: 404,
      headers: HEADERS,
    }
  );
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { year } =
      await context.params;

    if (!/^\d{4}$/.test(year)) {
      return unavailable();
    }

    const season =
      Number(year);

    if (
      season < 2020 ||
      season > 2100
    ) {
      return unavailable();
    }

    const readiness =
      getPublishedDocumentaryReadiness();

    const downloadParam =
      request.nextUrl.searchParams.get(
        "download"
      );

    if (
      downloadParam !== null &&
      downloadParam !== "1"
    ) {
      return unavailable();
    }

    const download =
      downloadParam === "1";

    if (
      !readiness.playbackEnabled ||
      (
        download &&
        !readiness.downloadEnabled
      )
    ) {
      return unavailable();
    }

    const signedUrl =
      await createPublishedDocumentarySignedUrl(
        season,
        download
      );

    if (!signedUrl) {
      return unavailable();
    }

    return new NextResponse(
      null,
      {
        status: 307,

        headers: {
          ...HEADERS,
          Location: signedUrl,
        },
      }
    );

  } catch {
    return unavailable();
  }
}