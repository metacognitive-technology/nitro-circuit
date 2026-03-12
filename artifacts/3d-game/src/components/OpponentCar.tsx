import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import CarBody from "./CarBody";
import type { CarStyle } from "@/lib/gameSocket";

interface OpponentState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  lap: number;
}

interface OpponentCarProps {
  state: OpponentState | null;
  color: string;
  style: CarStyle;
  startPosition: THREE.Vector3;
  visible: boolean;
}

export default function OpponentCar({ state, color, style, startPosition, visible }: OpponentCarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(startPosition.x + 2, 0.5, startPosition.z));
  const targetYaw = useRef(0);
  const wheelRotRef = useRef(0);
  const wheelFLRef = useRef<THREE.Mesh>(null);
  const wheelFRRef = useRef<THREE.Mesh>(null);
  const wheelBLRef = useRef<THREE.Mesh>(null);
  const wheelBRRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (!groupRef.current || !visible) return;

    if (state) {
      targetPos.current.set(state.x, 0.5, state.z);
      targetYaw.current = state.yaw;
      wheelRotRef.current += state.speed * delta * 0.5;
    }

    // Smooth lerp toward network target
    groupRef.current.position.lerp(targetPos.current, 0.25);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetYaw.current,
      0.25
    );

    if (wheelFLRef.current) wheelFLRef.current.rotation.x = wheelRotRef.current;
    if (wheelFRRef.current) wheelFRRef.current.rotation.x = wheelRotRef.current;
    if (wheelBLRef.current) wheelBLRef.current.rotation.x = wheelRotRef.current;
    if (wheelBRRef.current) wheelBRRef.current.rotation.x = wheelRotRef.current;
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} position={[startPosition.x + 2, 0.5, startPosition.z]}>
      <CarBody color={color} style={style} />

      {/* Wheels */}
      <mesh ref={wheelFLRef} position={[-1.3, -0.1, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelFRRef} position={[1.3, -0.1, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBLRef} position={[-1.3, -0.1, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBRRef} position={[1.3, -0.1, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>

      {/* Tail lights */}
      <mesh position={[0.7, 0.4, -2.2]}>
        <sphereGeometry args={[0.13, 8, 8]} />
        <meshStandardMaterial color="#ff2222" emissive="#ff2222" emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[-0.7, 0.4, -2.2]}>
        <sphereGeometry args={[0.13, 8, 8]} />
        <meshStandardMaterial color="#ff2222" emissive="#ff2222" emissiveIntensity={1.5} />
      </mesh>

      {/* Name tag - lap indicator above car */}
      {state && state.lap > 0 && (
        <mesh position={[0, 3, 0]}>
          <boxGeometry args={[1.5, 0.4, 0.05]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
        </mesh>
      )}
    </group>
  );
}
