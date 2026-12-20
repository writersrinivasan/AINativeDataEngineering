import { DatasetExplorer } from "@/components/DatasetExplorer";
import { Card } from "@/components/ui";

export default function DatasetsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Sandbox datasets</h1>
      <p className="max-w-3xl text-sm text-slate-600">
        Seeded synthetic samples shaped like the course datasets: PaySim and Home Credit for Banking; Synthea, claims and MIMIC-IV-demo for Healthcare. Every participant sees exactly the same rows, so golden-set answers are stable. Data-quality defects and one prompt-injection record are injected on purpose. The full public datasets are staged in the reference lab track (see the trainer kit, <i>Environment setup</i>).
      </p>
      <Card><DatasetExplorer /></Card>
    </div>
  );
}
