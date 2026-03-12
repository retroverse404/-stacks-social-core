import type { ParticipantView } from "../types/participant";
import { TableView } from "./TableView";
import { ThreeWorldView } from "./ThreeWorldView";

export type WorldMode = "three" | "table";

interface WorldContainerProps {
  participants: ParticipantView[];
  mode: WorldMode;
  onModeChange: (mode: WorldMode) => void;
}

export function WorldContainer({ participants, mode, onModeChange }: WorldContainerProps) {
  return (
    <section className="panel world-container" aria-label="Modular world container">
      <header className="world-header">
        <div>
          <h2>world</h2>
          <p>mode</p>
        </div>
        <div className="mode-toggle" role="tablist" aria-label="World mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "three"}
            className={mode === "three" ? "active" : ""}
            onClick={() => onModeChange("three")}
          >
            3D
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "table"}
            className={mode === "table" ? "active" : ""}
            onClick={() => onModeChange("table")}
          >
            2D
          </button>
        </div>
      </header>

      {mode === "three" ? <ThreeWorldView participants={participants} /> : <TableView participants={participants} />}
    </section>
  );
}
