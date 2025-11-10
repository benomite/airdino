import React from "react";
import { initializeBlock, useBase, useRecords } from "@airtable/blocks/interface/ui";
import "./style.css";
import DinoGame from "./DinoGame";

function AirdinoApp() {
  const base = useBase();
  const table = base.tables[0]; // Access the first (and only) table available to the extension
  const records = useRecords(table); // Get all records from the table

  return (
    <div className="min-h-screen relative bg-gray-gray50 dark:bg-gray-gray800">
      <DinoGame table={table} records={records} />
    </div>
  );
}

initializeBlock({ interface: () => <AirdinoApp /> });
