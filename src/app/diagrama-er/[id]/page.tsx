"use client";
import { useParams } from "next/navigation";
import { ERWorkspace } from "../../components/er-to-class";

export default function DiagramaERPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div style={{ height: "100dvh" }}>
      <ERWorkspace diagramId={id} backHref="/diagrama-er" />
    </div>
  );
}
