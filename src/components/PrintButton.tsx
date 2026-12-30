"use client";

import { btnCls, Icon } from "./ui";

export function PrintButton({ label = "Imprimer / enregistrer en PDF" }: { label?: string }) {
  return (
    <button type="button" className={`${btnCls} no-print`} onClick={() => window.print()}>
      <Icon name="printer" className="h-4 w-4" />
      {label}
    </button>
  );
}
