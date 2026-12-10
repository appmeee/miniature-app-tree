import { useEffect, useState } from "react";
import {
  siteDatabaseHeader,
  siteWithoutDatabase,
} from "@/lib/site/site-database-header";

let databaseAnswer: Promise<boolean> | null = null;

async function askWhetherDatabaseIsConfigured(): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/session");
    await response.text();
    return (
      response.ok &&
      response.headers.get(siteDatabaseHeader) !== siteWithoutDatabase
    );
  } catch {
    return false;
  }
}

export function useDatabaseConfigured(): boolean {
  const [databaseConfigured, setDatabaseConfigured] = useState(false);

  useEffect(() => {
    let stillShown = true;
    databaseAnswer ??= askWhetherDatabaseIsConfigured();
    void databaseAnswer.then((configured) => {
      if (stillShown) {
        setDatabaseConfigured(configured);
      }
    });
    return () => {
      stillShown = false;
    };
  }, []);

  return databaseConfigured;
}
