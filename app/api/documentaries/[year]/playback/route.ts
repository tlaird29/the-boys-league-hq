import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  createPublishedDocumentarySignedUrl,
  getPublishedDocumentaryReadiness,
  getPublishedDocumentaryLinks,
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

    const availabilityParam =
      request.nextUrl.searchParams.get(
        "availability"
      );

    const downloadParam =
      request.nextUrl.searchParams.get(
        "download"
      );

    if (
      availabilityParam !== null &&
      availabilityParam !== "1"
    ) {
      return unavailable();
    }

    if (
      downloadParam !== null &&
      downloadParam !== "1"
    ) {
      return unavailable();
    }

    const availabilityOnly =
      availabilityParam === "1";

    const download =
      downloadParam === "1";

    if (
      availabilityOnly &&
      download
    ) {
      return unavailable();
    }

    // All requests require the existing
    // verified historical publication policy.

    if (!readiness.playbackEnabled) {
      return unavailable();
    }

    if (
      download &&
      !readiness.downloadEnabled
    ) {
      return unavailable();
    }

    // Client components may request availability.
    // This does not generate a signed storage URL.
    //
    // The server still verifies the authenticated
    // viewer, exact published revision, completed
    // archive and commissioner approval.

    if (availabilityOnly) {
      const links =
        await getPublishedDocumentaryLinks(
          season
        );

      if (!links.videoUrl) {
        return unavailable();
      }

      return NextResponse.json(
        {
          season,

          playbackAvailable: true,

          downloadAvailable:
            Boolean(links.downloadUrl),
        },
        {
          status: 200,
          headers: HEADERS,
        }
      );
    }

    // Reauthorize actual playback and downloads
    // independently of the availability response.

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