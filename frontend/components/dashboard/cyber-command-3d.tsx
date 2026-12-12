"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";

export type NodeStatus = "operational" | "processing" | "warning" | "threat" | "offline";

export interface CommandNode {
  id: string;
  label: string;
  role: string;
  position: [number, number, number];
  status: NodeStatus;
  detail: string;
}

const STATUS_COLOR: Record<NodeStatus, string> = {
  operational: "#10b981",
  processing: "#22d3ee",
  warning: "#f59e0b",
  threat: "#ef4444",
  offline: "#64748b",
};

function TopologyScene({
  nodes,
  selectedId,
  onSelect,
}: {
  nodes: CommandNode[];
  selectedId: string | null;
  onSelect: (node: CommandNode) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.12;
    if (ringRef.current) ringRef.current.rotation.z -= delta * 0.16;
  });

  const linePositions = useMemo(() => {
    const arr: number[] = [];
    for (const n of nodes) {
      arr.push(0, 0, 0, n.position[0], n.position[1], n.position[2]);
    }
    return new Float32Array(arr);
  }, [nodes]);

  return (
    <group ref={groupRef}>
      {/* Central Holographic Core */}
      <mesh>
        <octahedronGeometry args={[0.48, 1]} />
        <meshStandardMaterial
          color="#1d4ed8"
          emissive="#3b82f6"
          emissiveIntensity={0.8}
          metalness={0.5}
          roughness={0.2}
          wireframe
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.2, 0, 0]}>
        <torusGeometry args={[1.95, 0.012, 8, 96]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} />
      </mesh>

      {/* Connection Lines */}
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#60a5fa" transparent opacity={0.32} />
      </lineSegments>

      {/* Platform Nodes */}
      {nodes.map((node) => {
        const color = STATUS_COLOR[node.status];
        const isSelected = selectedId === node.id;
        return (
          <mesh
            key={node.id}
            position={node.position}
            scale={isSelected ? 1.35 : 1}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(node);
            }}
          >
            <sphereGeometry args={[0.14, 18, 18]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={isSelected ? 1.5 : 0.85}
              roughness={0.25}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export function CyberCommand3D({
  threatsCount = 0,
  suspiciousCount = 0,
  totalScans = 0,
  mlAvailable = true,
  whisperAvailable = true,
}: {
  threatsCount?: number;
  suspiciousCount?: number;
  totalScans?: number;
  mlAvailable?: boolean;
  whisperAvailable?: boolean;
}) {
  const nodes: CommandNode[] = useMemo(() => {
    const threatState: NodeStatus = threatsCount > 0 ? "threat" : suspiciousCount > 0 ? "warning" : "operational";
    return [
      {
        id: "msg",
        label: "Message Scanner",
        role: "NLP + Rules",
        position: [1.8, 0.5, 0.3],
        status: threatState,
        detail: `${totalScans} total user scans recorded`,
      },
      {
        id: "audio",
        label: "Voice Intelligence",
        role: "Faster-Whisper",
        position: [1.3, -0.6, 1.3],
        status: whisperAvailable ? "operational" : "offline",
        detail: whisperAvailable ? "Whisper CPU transcription ready" : "Whisper offline / disabled",
      },
      {
        id: "url",
        label: "URL Scanner",
        role: "SSRF-Safe Parser",
        position: [-1.7, 0.6, 0.5],
        status: "operational",
        detail: "Offline structural & homograph inspection",
      },
      {
        id: "email",
        label: "Email Security",
        role: "Header & Spoof",
        position: [-1.2, -0.7, 1.2],
        status: "operational",
        detail: "SPF/DKIM/DMARC & Reply-To mismatch checks",
      },
      {
        id: "doc",
        label: "Document Scanner",
        role: "PDF / DOCX / TXT",
        position: [0.3, 1.35, -1.1],
        status: "operational",
        detail: "Static text, metadata & macro inspection",
      },
      {
        id: "qr",
        label: "QR Decoder",
        role: "OpenCV Local",
        position: [-0.4, 1.3, 1.15],
        status: "operational",
        detail: "Local QR & UPI URI validation",
      },
      {
        id: "ai",
        label: "AI Detection Engine",
        role: "LinearSVC + TF-IDF",
        position: [0.0, -1.35, -0.8],
        status: mlAvailable ? "operational" : "warning",
        detail: mlAvailable ? "Calibrated ML pipeline loaded" : "Rules-only fallback active",
      },
      {
        id: "intel",
        label: "Threat Intelligence",
        role: "24 Fraud Rules",
        position: [1.4, 0.8, -1.1],
        status: "operational",
        detail: "Multilingual EN/HI/KN/UR rule engine",
      },
      {
        id: "risk",
        label: "Risk Assessment",
        role: "Multi-Signal Engine",
        position: [-1.4, 0.2, -1.3],
        status: threatState,
        detail: threatsCount > 0 ? `${threatsCount} confirmed threat(s) in range` : "No active threats in range",
      },
      {
        id: "db",
        label: "Database & Audit",
        role: "SQLAlchemy + Logs",
        position: [0.4, -0.9, 1.5],
        status: "operational",
        detail: "Encrypted sessions & privacy-safe audit logs",
      },
    ];
  }, [threatsCount, suspiciousCount, totalScans, mlAvailable, whisperAvailable]);

  const [selected, setSelected] = useState<CommandNode | null>(nodes[0]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <div className="relative h-[280px] overflow-hidden rounded-xl border border-border/80 bg-[#050b18]">
        <Canvas camera={{ position: [0, 0.5, 4.4], fov: 45 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[3, 4, 5]} intensity={2.2} color="#dbeafe" />
          <pointLight position={[-3, -2, 2]} intensity={18} color="#3b82f6" />
          <TopologyScene nodes={nodes} selectedId={selected?.id ?? null} onSelect={setSelected} />
        </Canvas>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2 text-[10px]">
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-400">● Operational</span>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-400">● Warning</span>
          <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-red-400">● Threat</span>
          <span className="rounded-full bg-slate-500/15 px-2 py-0.5 text-slate-400">● Offline</span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-muted/20 p-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Selected Node</p>
          {selected ? (
            <div className="mt-2 space-y-1.5">
              <p className="text-sm font-semibold">{selected.label}</p>
              <p className="text-xs text-electric">{selected.role}</p>
              <p className="text-xs text-muted-foreground">{selected.detail}</p>
            </div>
          ) : null}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-1.5">
          {nodes.slice(0, 6).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelected(n)}
              className="flex items-center gap-1.5 truncate rounded-lg border border-border/60 px-2 py-1 text-left text-[11px] hover:bg-accent/50"
            >
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: STATUS_COLOR[n.status] }}
              />
              <span className="truncate">{n.label.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
