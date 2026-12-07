
import type {
  CareerRecordDatabaseLoader,
} from "./career-record-database-reader";

export const CAREER_PUBLICATION_QUERY =
  "SELECT public.read_verified_career_record_publication() AS publication";

export type CareerRecordQueryExecutor = (
  statement: string
) => Promise<{
  rows: readonly {
    publication: unknown;
  }[];
}>;

export function createCareerRecordPrivateTransport(
  execute: CareerRecordQueryExecutor
): CareerRecordDatabaseLoader {

  return async () => {

    const result = await execute(
      CAREER_PUBLICATION_QUERY
    );

    if (
      !result ||
      !Array.isArray(result.rows) ||
      result.rows.length !== 1
    ) {
      throw new Error(
        "Invalid career publication response."
      );
    }

    const row = result.rows[0];

    if (
      !row ||
      !Object.prototype.hasOwnProperty.call(
        row,
        "publication"
      )
    ) {
      throw new Error(
        "Career publication response is incomplete."
      );
    }

    return row.publication;
  };
}
