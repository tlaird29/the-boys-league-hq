
export type StandaloneTradeAsset = {
  id: string;
  name: string;
  grade: number;
};

export type BltiPackageSettings = {
  secondSurplusDiscount: number;
  thirdSurplusDiscount: number;
};

export const BLTI_PACKAGE_POLICY = {
  maximumTradeGap: 25,
  maximumPlayersPerSide: 3,
  secondSurplusDiscount: 0.30,
  thirdSurplusDiscount: 0.45,
  includeWaiverAdditionValues: false,
  calibrated: false,
} as const;

export function validBltiPackageSettings(
  settings: BltiPackageSettings
): boolean {
  return (
    Number.isFinite(
      settings.secondSurplusDiscount
    ) &&
    Number.isFinite(
      settings.thirdSurplusDiscount
    ) &&
    settings.secondSurplusDiscount >= 0 &&
    settings.secondSurplusDiscount <= 0.75 &&
    settings.thirdSurplusDiscount >=
      settings.secondSurplusDiscount &&
    settings.thirdSurplusDiscount <= 0.85
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

export function evaluateStandalonePackage(
  sideA: readonly StandaloneTradeAsset[],
  sideB: readonly StandaloneTradeAsset[],
  settings: BltiPackageSettings =
    BLTI_PACKAGE_POLICY
) {
  const all = [...sideA, ...sideB];

  if (
    !validBltiPackageSettings(settings) ||
    sideA.length < 1 ||
    sideB.length < 1 ||
    sideA.length > 3 ||
    sideB.length > 3 ||
    new Set(
      all.map(player => player.id)
    ).size !== all.length ||
    all.some(player =>
      !player.id.trim() ||
      !player.name.trim() ||
      !Number.isFinite(player.grade) ||
      player.grade < 0 ||
      player.grade > 100
    )
  ) {
    return {
      status: "unavailable" as const,
      reason: "Invalid trade package.",
      assessment: null,
      officialRulingsEnabled: false,
    };
  }

  const matchedPlayers =
    Math.min(sideA.length, sideB.length);

  function calculate(
    players: readonly StandaloneTradeAsset[]
  ) {
    const sorted = [...players].sort(
      (a, b) =>
        b.grade - a.grade ||
        a.id.localeCompare(b.id)
    );

    const details = sorted.map(
      (player, index) => {
        const surplusIndex =
          index - matchedPlayers;

        const discount =
          surplusIndex < 0
            ? 0
            : surplusIndex === 0
              ? settings.secondSurplusDiscount
              : settings.thirdSurplusDiscount;

        return {
          ...player,
          discount,
          adjustedGrade:
            round(
              player.grade * (1 - discount)
            ),
        };
      }
    );

    const raw = round(
      sorted.reduce(
        (sum, player) => sum + player.grade,
        0
      )
    );

    const adjusted = round(
      details.reduce(
        (sum, player) =>
          sum + player.adjustedGrade,
        0
      )
    );

    return {
      raw,
      adjusted,
      packageDiscount: round(raw - adjusted),
      details,
    };
  }

  const a = calculate(sideA);
  const b = calculate(sideB);

  const signedGap =
    round(a.adjusted - b.adjusted);

  const gap = Math.abs(signedGap);

  const withinThreshold =
    gap <= BLTI_PACKAGE_POLICY.maximumTradeGap;

  const favoredSide =
    signedGap > 0
      ? "B"
      : signedGap < 0
        ? "A"
        : null;

  return {
    status: "calculated" as const,
    reason: null,
    assessment: {
      rawA: a.raw,
      rawB: b.raw,
      adjustedA: a.adjusted,
      adjustedB: b.adjusted,
      packageDiscountA: a.packageDiscount,
      packageDiscountB: b.packageDiscount,
      playersA: a.details,
      playersB: b.details,
      signedGap,
      gap,
      withinThreshold,
      favoredSide,
      recommendation:
        withinThreshold
          ? "Within numerical trade limit"
          : "Outside numerical trade limit",
      goodFaith:
        "Roster needs and manager context require separate evaluation.",
      waiverAdditionValueA: 0,
      waiverAdditionValueB: 0,
      provisional: true,
    },
    officialRulingsEnabled: false,
  };
}
