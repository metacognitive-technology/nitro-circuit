import type { CarStyle } from "@/lib/gameSocket";

interface CarBodyProps {
  color: string;
  style: CarStyle;
}

export default function CarBody({ color, style }: CarBodyProps) {
  const dark = darken(color);

  switch (style) {
    case "formula":  return <FormulaBody color={color} dark={dark} />;
    case "muscle":   return <MuscleBody  color={color} dark={dark} />;
    case "buggy":    return <BuggyBody   color={color} dark={dark} />;
    case "van":      return <VanBody     color={color} dark={dark} />;
    case "sport":    return <SportBody   color={color} dark={dark} />;
    case "truck":    return <TruckBody   color={color} dark={dark} />;
    case "kart":     return <KartBody    color={color} dark={dark} />;
    case "pickup":   return <PickupBody  color={color} dark={dark} />;
    default:         return <FormulaBody color={color} dark={dark} />;
  }
}

function FormulaBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Very low flat body */}
      <mesh castShadow position={[0, 0.2, 0]}>
        <boxGeometry args={[2.4, 0.35, 4.5]} />
        <meshStandardMaterial color={color} metalness={0.7} roughness={0.2} />
      </mesh>
      {/* Raised cockpit pod */}
      <mesh castShadow position={[0, 0.55, -0.2]}>
        <boxGeometry args={[1, 0.4, 1.6]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Nose cone */}
      <mesh castShadow position={[0, 0.15, 2.4]}>
        <boxGeometry args={[1.4, 0.25, 0.6]} />
        <meshStandardMaterial color={color} metalness={0.7} roughness={0.2} />
      </mesh>
      {/* Front wing */}
      <mesh castShadow position={[0, 0.07, 2.9]}>
        <boxGeometry args={[3.4, 0.08, 0.6]} />
        <meshStandardMaterial color="#111" roughness={0.8} />
      </mesh>
      {/* Rear wing */}
      <mesh castShadow position={[0, 0.9, -2.0]}>
        <boxGeometry args={[2.6, 0.08, 0.5]} />
        <meshStandardMaterial color="#111" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[-1.1, 0.5, -2.0]}>
        <boxGeometry args={[0.08, 0.8, 0.4]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[1.1, 0.5, -2.0]}>
        <boxGeometry args={[0.08, 0.8, 0.4]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      {/* Sidepods */}
      <mesh castShadow position={[-1.1, 0.2, 0.2]}>
        <boxGeometry args={[0.4, 0.3, 2.4]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[1.1, 0.2, 0.2]}>
        <boxGeometry args={[0.4, 0.3, 2.4]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.3} />
      </mesh>
    </>
  );
}

function MuscleBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Long main body */}
      <mesh castShadow position={[0, 0.4, 0]}>
        <boxGeometry args={[2.4, 0.65, 5]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.25} />
      </mesh>
      {/* Fastback roof */}
      <mesh castShadow position={[0, 1.0, -0.8]}>
        <boxGeometry args={[2.0, 0.55, 2.4]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Long hood */}
      <mesh castShadow position={[0, 0.65, 1.6]}>
        <boxGeometry args={[2.2, 0.15, 1.6]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.25} />
      </mesh>
      {/* Hood scoop */}
      <mesh castShadow position={[0, 0.8, 1.2]}>
        <boxGeometry args={[0.8, 0.2, 0.8]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.05, 0.5]}>
        <boxGeometry args={[1.8, 0.5, 0.1]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.6} />
      </mesh>
      {/* Spoiler */}
      <mesh castShadow position={[0, 1.05, -2.3]}>
        <boxGeometry args={[2.2, 0.12, 0.5]} />
        <meshStandardMaterial color="#222" roughness={0.8} />
      </mesh>
    </>
  );
}

function BuggyBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Chunky narrow body */}
      <mesh castShadow position={[0, 0.6, 0]}>
        <boxGeometry args={[1.8, 0.9, 3.6]} />
        <meshStandardMaterial color={color} metalness={0.3} roughness={0.7} />
      </mesh>
      {/* High cab */}
      <mesh castShadow position={[0, 1.3, -0.1]}>
        <boxGeometry args={[1.6, 0.8, 2.0]} />
        <meshStandardMaterial color={dark} metalness={0.2} roughness={0.8} />
      </mesh>
      {/* Roll cage bars */}
      <mesh castShadow position={[-0.85, 1.7, 0]}>
        <boxGeometry args={[0.1, 1.2, 0.1]} />
        <meshStandardMaterial color="#555" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh castShadow position={[0.85, 1.7, 0]}>
        <boxGeometry args={[0.1, 1.2, 0.1]} />
        <meshStandardMaterial color="#555" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh castShadow position={[0, 2.25, 0]}>
        <boxGeometry args={[1.7, 0.1, 0.1]} />
        <meshStandardMaterial color="#555" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.5, 0.9]}>
        <boxGeometry args={[1.4, 0.6, 0.1]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.5} />
      </mesh>
      {/* Front bash bar */}
      <mesh castShadow position={[0, 0.5, 1.9]}>
        <boxGeometry args={[2.0, 0.3, 0.25]} />
        <meshStandardMaterial color="#444" metalness={0.8} roughness={0.3} />
      </mesh>
    </>
  );
}

function VanBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Tall boxy body */}
      <mesh castShadow position={[0, 0.85, 0]}>
        <boxGeometry args={[2.3, 1.8, 4.2]} />
        <meshStandardMaterial color={color} metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Cab section (darker) */}
      <mesh castShadow position={[0, 0.85, 1.3]}>
        <boxGeometry args={[2.32, 1.82, 1.6]} />
        <meshStandardMaterial color={dark} metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.1, 2.12]}>
        <boxGeometry args={[1.9, 1.1, 0.08]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.55} />
      </mesh>
      {/* Side windows */}
      <mesh position={[1.16, 1.1, 0.5]}>
        <boxGeometry args={[0.08, 0.7, 1.5]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.5} />
      </mesh>
      <mesh position={[-1.16, 1.1, 0.5]}>
        <boxGeometry args={[0.08, 0.7, 1.5]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.5} />
      </mesh>
      {/* Roof rack */}
      <mesh castShadow position={[0, 1.77, 0]}>
        <boxGeometry args={[2.0, 0.08, 3.6]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
    </>
  );
}

// ── Sport GT ──────────────────────────────────────────────────────
function SportBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Low wide body */}
      <mesh castShadow position={[0, 0.28, 0]}>
        <boxGeometry args={[2.6, 0.38, 4.8]} />
        <meshStandardMaterial color={color} metalness={0.8} roughness={0.15} />
      </mesh>
      {/* Fastback cabin */}
      <mesh castShadow position={[0, 0.72, -0.4]}>
        <boxGeometry args={[2.0, 0.55, 2.6]} />
        <meshStandardMaterial color={dark} metalness={0.6} roughness={0.2} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 0.88, 0.85]}>
        <boxGeometry args={[1.85, 0.48, 0.1]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.55} />
      </mesh>
      {/* Hood vent */}
      <mesh castShadow position={[0, 0.55, 1.5]}>
        <boxGeometry args={[1.0, 0.15, 1.0]} />
        <meshStandardMaterial color={dark} roughness={0.5} metalness={0.4} />
      </mesh>
      {/* Rear diffuser */}
      <mesh castShadow position={[0, 0.18, -2.45]}>
        <boxGeometry args={[2.4, 0.22, 0.3]} />
        <meshStandardMaterial color="#111" roughness={0.9} />
      </mesh>
      {/* Spoiler */}
      <mesh castShadow position={[0, 1.12, -2.2]}>
        <boxGeometry args={[2.4, 0.09, 0.55]} />
        <meshStandardMaterial color="#111" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[-1.05, 0.75, -2.2]}>
        <boxGeometry args={[0.08, 0.75, 0.45]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[1.05, 0.75, -2.2]}>
        <boxGeometry args={[0.08, 0.75, 0.45]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      {/* Side skirts */}
      <mesh castShadow position={[-1.32, 0.15, 0]}>
        <boxGeometry args={[0.08, 0.25, 4.4]} />
        <meshStandardMaterial color="#111" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[1.32, 0.15, 0]}>
        <boxGeometry args={[0.08, 0.25, 4.4]} />
        <meshStandardMaterial color="#111" roughness={0.9} />
      </mesh>
    </>
  );
}

// ── Big Rig Truck ─────────────────────────────────────────────────
function TruckBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Chassis */}
      <mesh castShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[2.5, 0.4, 5.5]} />
        <meshStandardMaterial color={dark} metalness={0.6} roughness={0.4} />
      </mesh>
      {/* High cab */}
      <mesh castShadow position={[0, 1.3, 1.2]}>
        <boxGeometry args={[2.4, 2.0, 2.6]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.6, 2.52]}>
        <boxGeometry args={[2.1, 1.1, 0.08]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.5} />
      </mesh>
      {/* Exhaust stacks */}
      <mesh castShadow position={[-1.0, 2.1, 0.3]}>
        <cylinderGeometry args={[0.1, 0.12, 2.4, 7]} />
        <meshStandardMaterial color="#666" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[1.0, 2.1, 0.3]}>
        <cylinderGeometry args={[0.1, 0.12, 2.4, 7]} />
        <meshStandardMaterial color="#666" metalness={0.9} roughness={0.3} />
      </mesh>
      {/* Grill */}
      <mesh castShadow position={[0, 1.0, 2.56]}>
        <boxGeometry args={[2.3, 1.2, 0.12]} />
        <meshStandardMaterial color="#333" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Bull bar */}
      <mesh castShadow position={[0, 0.5, 2.7]}>
        <boxGeometry args={[2.5, 0.35, 0.18]} />
        <meshStandardMaterial color="#555" metalness={0.9} roughness={0.2} />
      </mesh>
    </>
  );
}

// ── Go-Kart ───────────────────────────────────────────────────────
function KartBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Flat chassis pan */}
      <mesh castShadow position={[0, 0.1, 0]}>
        <boxGeometry args={[1.8, 0.15, 3.4]} />
        <meshStandardMaterial color={dark} metalness={0.5} roughness={0.5} />
      </mesh>
      {/* Body fairing front */}
      <mesh castShadow position={[0, 0.28, 1.2]}>
        <boxGeometry args={[1.7, 0.35, 0.9]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
      </mesh>
      {/* Body fairing rear */}
      <mesh castShadow position={[0, 0.28, -0.8]}>
        <boxGeometry args={[1.6, 0.32, 1.4]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
      </mesh>
      {/* Seat */}
      <mesh castShadow position={[0.15, 0.5, -0.3]}>
        <boxGeometry args={[0.8, 0.7, 1.1]} />
        <meshStandardMaterial color="#222" roughness={0.9} />
      </mesh>
      {/* Steering column */}
      <mesh castShadow position={[0, 0.65, 0.7]}>
        <cylinderGeometry args={[0.05, 0.05, 0.8, 6]} />
        <meshStandardMaterial color="#555" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Steering wheel */}
      <mesh castShadow position={[0, 0.9, 0.7]} rotation={[Math.PI / 4, 0, 0]}>
        <torusGeometry args={[0.25, 0.04, 8, 16]} />
        <meshStandardMaterial color="#111" roughness={0.7} />
      </mesh>
      {/* Number plate */}
      <mesh position={[0, 0.32, 1.66]}>
        <boxGeometry args={[0.9, 0.25, 0.05]} />
        <meshStandardMaterial color="#fff" roughness={0.4} />
      </mesh>
    </>
  );
}

// ── Pickup Truck ──────────────────────────────────────────────────
function PickupBody({ color, dark }: { color: string; dark: string }) {
  return (
    <>
      {/* Main body */}
      <mesh castShadow position={[0, 0.5, 0.2]}>
        <boxGeometry args={[2.3, 0.8, 4.8]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.45} />
      </mesh>
      {/* Cab */}
      <mesh castShadow position={[0, 1.25, 0.9]}>
        <boxGeometry args={[2.2, 1.0, 2.2]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.45} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 1.4, 2.01]}>
        <boxGeometry args={[1.9, 0.75, 0.08]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.55} />
      </mesh>
      {/* Rear window */}
      <mesh position={[0, 1.4, -0.1]}>
        <boxGeometry args={[1.9, 0.6, 0.08]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.45} />
      </mesh>
      {/* Truck bed (open) */}
      <mesh castShadow position={[0, 0.42, -1.7]}>
        <boxGeometry args={[2.28, 0.12, 2.4]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[-1.08, 0.82, -1.7]}>
        <boxGeometry args={[0.12, 0.6, 2.4]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[1.08, 0.82, -1.7]}>
        <boxGeometry args={[0.12, 0.6, 2.4]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.82, -2.9]}>
        <boxGeometry args={[2.28, 0.6, 0.12]} />
        <meshStandardMaterial color={dark} roughness={0.7} />
      </mesh>
      {/* Light bar on roof */}
      <mesh castShadow position={[0, 1.82, 0.9]}>
        <boxGeometry args={[1.8, 0.14, 0.25]} />
        <meshStandardMaterial color="#222" roughness={0.6} metalness={0.5} />
      </mesh>
      {/* Front bumper */}
      <mesh castShadow position={[0, 0.4, 2.52]}>
        <boxGeometry args={[2.35, 0.35, 0.2]} />
        <meshStandardMaterial color="#333" metalness={0.8} roughness={0.3} />
      </mesh>
    </>
  );
}

// ── Simple color darkening utility ────────────────────────────────
function darken(hex: string): string {
  if (!hex || hex.length < 7) return "#444444";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const factor = 0.65;
  const dr = Math.round(r * factor).toString(16).padStart(2, "0");
  const dg = Math.round(g * factor).toString(16).padStart(2, "0");
  const db = Math.round(b * factor).toString(16).padStart(2, "0");
  return `#${dr}${dg}${db}`;
}
