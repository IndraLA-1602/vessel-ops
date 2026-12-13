"use client";

import React from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import VesselEditor from "@/components/VesselEditor";

export default function VesselDetailPage() {
  const params = useParams();
  const id = Number(params.id);

  return (
    <AppShell title="Detail & Realisasi Sheet Kapal">
      <VesselEditor vesselId={Number.isFinite(id) ? id : undefined} />
    </AppShell>
  );
}
