
import type { ReactNode } from "react";

import LeagueLegacyDirectory
  from "../components/league-legacy-directory";

import "../league-legacy-directory.css";

type Props = {
  children: ReactNode;
};

export default function RaftersLayout({
  children,
}: Props) {

  return (
    <>
      {children}

      <div className="legacy-directory-container">

        <LeagueLegacyDirectory
          mode="championships"
        />

      </div>
    </>
  );
}
