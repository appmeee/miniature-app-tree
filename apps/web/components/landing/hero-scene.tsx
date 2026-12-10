"use client";

import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";

// Simple geometric shape to represent messages
function MessageNode({
  position,
  color = "#3B82F6",
  delay = 0,
}: {
  position: [number, number, number];
  color?: string;
  delay?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      // Subtle floating animation
      meshRef.current.position.y =
        position[1] + Math.sin(state.clock.elapsedTime * 0.8 + delay) * 0.15;
      meshRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.5 + delay) * 0.2;
    }
  });

  return (
    <Float speed={1} rotationIntensity={0.3} floatIntensity={0.3}>
      <mesh ref={meshRef} position={position}>
        <octahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.2}
          roughness={0.4}
          metalness={0.6}
        />
      </mesh>
    </Float>
  );
}

// Simple connection lines between nodes
function ConnectionLines() {
  const lineRef = useRef<THREE.Group>(null);

  const geometry = useMemo(() => {
    const points = [
      new THREE.Vector3(-2, 0.5, 0),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(2, -0.5, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-2, 0.5, 0),
    ];

    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
    return new THREE.BufferGeometry().setFromPoints(curve.getPoints(30));
  }, []);

  useFrame((state) => {
    if (lineRef.current) {
      lineRef.current.rotation.y = state.clock.elapsedTime * 0.1;
    }
  });

  return (
    <group ref={lineRef}>
      <line>
        <primitive object={geometry} />
        <lineBasicMaterial color="#3B82F6" opacity={0.15} transparent />
      </line>
    </group>
  );
}

// Main scene component
function Scene() {
  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 5, 5]} intensity={0.6} />

      {/* Message nodes representing different platforms */}
      <MessageNode position={[-2, 0.5, 0]} color="#EA4335" delay={0} />
      <MessageNode position={[2, -0.5, 0]} color="#4A154B" delay={1} />
      <MessageNode position={[0, 0.5, -1.5]} color="#5865F2" delay={2} />
      <MessageNode position={[0, -0.5, 1.5]} color="#0078D4" delay={3} />

      {/* Connection lines */}
      <ConnectionLines />

      {/* Central hub */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial
          color="#1F2937"
          emissive="#3B82F6"
          emissiveIntensity={0.3}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
    </>
  );
}

export function HeroScene() {
  return (
    <>
      {/* Accessibility description for screen readers */}
      <div className="sr-only">
        <h2>Interactive Animation</h2>
        <p>
          An animated 3D visualization showing different messaging platforms
          (Gmail, Slack, Discord, and Outlook) connected to a central hub,
          representing how AppMeee unifies all your communications.
        </p>
      </div>

      {/* Canvas with performance optimizations */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Canvas
          camera={{ position: [0, 0, 6], fov: 45 }}
          gl={{
            antialias: false, // Disable for better performance
            alpha: true,
            powerPreference: "low-power", // Prefer integrated GPU
            failIfMajorPerformanceCaveat: true, // Fallback if WebGL is slow
          }}
          dpr={[1, 1.5]} // Limit pixel ratio for performance
          performance={{ min: 0.5 }} // Reduce quality if FPS drops
          style={{ background: "transparent" }}
        >
          <Scene />
        </Canvas>
      </div>
    </>
  );
}
