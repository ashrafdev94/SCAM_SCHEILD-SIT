"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function shieldGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.45);
  shape.lineTo(1.05, 1.05);
  shape.lineTo(1.02, -0.15);
  shape.bezierCurveTo(0.98, 0.85, 0.62, 1.25, 0.0, 1.5);
  shape.bezierCurveTo(0.62, 1.25, 0.98, 0.85, 1.02, -0.15);
  // Build a symmetric shield profile.
  const shield = new THREE.Shape();
  shield.moveTo(0, 1.5);
  shield.lineTo(1.12, 1.02);
  shield.lineTo(1.08, -0.05);
  shield.bezierCurveTo(1.02, -0.95, 0.58, -1.45, 0, -1.72);
  shield.bezierCurveTo(-0.58, -1.45, -1.02, -0.95, -1.08, -0.05);
  shield.lineTo(-1.12, 1.02);
  shield.closePath();
  return new THREE.ExtrudeGeometry(shield, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 24,
  });
}

function ShieldModel() {
  const group = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => shieldGeometry(), []);

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.28;
      group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.08;
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.06;
    }
    if (ringA.current) ringA.current.rotation.z += delta * 0.18;
    if (ringB.current) ringB.current.rotation.z -= delta * 0.13;
  });

  return (
    <group ref={group} scale={1.02}>
      <mesh geometry={geometry} position={[0, 0, -0.14]}>
        <meshStandardMaterial
          color="#1e4f9e"
          metalness={0.55}
          roughness={0.25}
          emissive="#2563eb"
          emissiveIntensity={0.7}
        />
      </mesh>
      <mesh geometry={geometry} position={[0, 0, -0.14]} scale={1.012}>
        <meshBasicMaterial color="#bfdbfe" wireframe transparent opacity={0.42} />
      </mesh>
      <mesh position={[0, -0.05, 0.18]} scale={0.52}>
        <torusGeometry args={[1.02, 0.028, 12, 72]} />
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.85} />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.3, 0, 0]} position={[0, -0.1, 0]}>
        <torusGeometry args={[1.85, 0.008, 8, 128]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.7} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.8, 0.4, 0]} position={[0, -0.1, 0]}>
        <torusGeometry args={[2.15, 0.006, 8, 128]} />
        <meshBasicMaterial color="#3b82f6" transparent opacity={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <sphereGeometry args={[0.16, 24, 24]} />
        <meshStandardMaterial color="#bfdbfe" emissive="#60a5fa" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

function Particles() {
  const positions = useMemo(() => {
    const array = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      const radius = 2.4 + Math.random() * 2.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      array[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      array[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.7;
      array[i * 3 + 2] = radius * Math.cos(phi);
    }
    return array;
  }, []);
  const points = useRef<THREE.Points>(null);
  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.02;
  });
  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.018} color="#93c5fd" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

export default function ShieldCanvas() {
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 3.6], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={3.4} color="#e0edff" />
      <directionalLight position={[-3, -1, 2]} intensity={1.6} color="#93c5fd" />
      <pointLight position={[-4, -2, 2]} intensity={45} color="#8b5cf6" />
      <pointLight position={[4, 2, -2]} intensity={35} color="#3b82f6" />
      <pointLight position={[0, 0, 4]} intensity={18} color="#dbeafe" />
      <ShieldModel />
      <Particles />
    </Canvas>
  );
}
