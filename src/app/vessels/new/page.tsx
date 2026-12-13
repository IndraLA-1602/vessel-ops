"use client";

import React from "react";
import AppShell from "@/components/AppShell";
import VesselEditor from "@/components/VesselEditor";

export default function NewVesselPage() {
  return (
    <AppShell title="Tambah Sheet Kapal Baru">
      <VesselEditor />
    </AppShell>
  );
}
