
import {
  TROPHY_PUBLICATION_QUERY,
  type TrophyPublicationExecutor,
} from "./manager-trophy-publication";

export const LEASED_TROPHY_PUBLICATION_QUERY =
  "SELECT public.publish_leased_manager_trophy_archive($1::text, $2::uuid, $3::bigint, $4::text, $5::jsonb, $6::boolean, $7::boolean) AS revision";

export type HistoricalPublicationLease = {

  executionKey: string;

  executionToken: string;
};

export function createLeasedPublicationExecutor(
  lease: HistoricalPublicationLease,
  execute: TrophyPublicationExecutor
): TrophyPublicationExecutor {

  if (
    !lease.executionKey.trim() ||
    lease.executionKey.length > 160 ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(lease.executionToken)
  ) {

    throw new Error(
      "Invalid historical publication lease."
    );
  }

  const executionKey =
    lease.executionKey;

  const executionToken =
    lease.executionToken;

  return async (
    statement,
    parameters
  ) => {

    if (
      statement !== TROPHY_PUBLICATION_QUERY ||
      parameters.length !== 5
    ) {

      throw new Error(
        "Unsupported historical publication query."
      );
    }

    return execute(

      LEASED_TROPHY_PUBLICATION_QUERY,

      [
        executionKey,
        executionToken,
        ...parameters,
      ]
    );
  };
}
