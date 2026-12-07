
export type HistoricalRecordPermissions = {
  personalRetrieval: boolean;
  historicalRetention: boolean;
  calculatedStatisticsRetention: boolean;
  automaticImport: boolean;
  leaguePublication: boolean;
};

export function evaluateHistoricalRecordAuthorization(
  permissions: HistoricalRecordPermissions
) {
  const storageIssues: string[] = [];

  if (permissions.personalRetrieval !== true) {
    storageIssues.push(
      "Personal retrieval is not authorized."
    );
  }

  if (permissions.historicalRetention !== true) {
    storageIssues.push(
      "Historical retention is not authorized."
    );
  }

  if (
    permissions.calculatedStatisticsRetention !== true
  ) {
    storageIssues.push(
      "Calculated statistics retention is not authorized."
    );
  }

  if (permissions.automaticImport !== true) {
    storageIssues.push(
      "Automatic historical import is not authorized."
    );
  }

  const publicationIssues = [...storageIssues];

  if (permissions.leaguePublication !== true) {
    publicationIssues.push(
      "League publication is not authorized."
    );
  }

  return {
    storageAllowed: storageIssues.length === 0,
    publicationAllowed: publicationIssues.length === 0,
    storageIssues,
    publicationIssues,
  };
}
