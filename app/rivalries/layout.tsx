
import type { ReactNode } from "react";

import LeagueLegacyDirectory
  from "../components/league-legacy-directory";

import "../league-legacy-directory.css";

type Props = {
  children: ReactNode;
};

export default function RivalriesLayout({
  children,
}: Props) {

  return (
    <>
      {children}

      <div className="legacy-directory-container">

        <LeagueLegacyDirectory
          mode="rivalries"
        />

      </div>
    </>
  );
}
