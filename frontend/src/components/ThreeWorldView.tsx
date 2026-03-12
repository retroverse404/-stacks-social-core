import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ParticipantView } from "../types/participant";
import { participantColor, participantInitials } from "../lib/participantDisplay";

interface ThreeWorldViewProps {
  participants: ParticipantView[];
}

interface SeatMeshes {
  group: THREE.Group;
  avatarRoot: THREE.Group;
  body: THREE.Mesh;
  facePlate: THREE.Mesh;
  speakerRing: THREE.Mesh;
  micBadge: THREE.Mesh;
  localHalo: THREE.Mesh;
}

function colorFor(participant: ParticipantView): THREE.Color {
  return new THREE.Color(participantColor(participant));
}

function participantSeed(participant: ParticipantView): number {
  const source = `${participant.identity}:${participant.sid}:${participant.name}`;
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash << 5) - hash + source.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function seatBadgeSprite(participant: ParticipantView): THREE.Sprite {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ color: colorFor(participant) }));
  }

  ctx.fillStyle = "rgba(10, 14, 22, 0.92)";
  ctx.fillRect(26, 148, size - 52, 320);

  ctx.lineWidth = 12;
  ctx.strokeStyle = participantColor(participant);
  ctx.strokeRect(34, 156, size - 68, 304);

  ctx.fillStyle = "#f3f6ff";
  ctx.font = "bold 150px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(participantInitials(participant.name), size / 2, 260);

  ctx.font = "600 58px system-ui";
  ctx.fillStyle = "#d8e4ff";
  ctx.fillText(participant.name.slice(0, 14), size / 2, 382);

  if (participant.isLocal) {
    ctx.font = "700 44px system-ui";
    ctx.fillStyle = "#7fd3ff";
    ctx.fillText("YOU", size / 2, 438);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.6, 1.6, 1);
  return sprite;
}

export function ThreeWorldView({ participants }: ThreeWorldViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const participantsRef = useRef<ParticipantView[]>(participants);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#000000");
    scene.fog = new THREE.FogExp2(0x000000, 0.15);

    const camera = new THREE.PerspectiveCamera(50, host.clientWidth / host.clientHeight, 0.1, 100);
    camera.position.set(0, 5.4, 7.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0x343434, 0.2);
    scene.add(ambient);

    const overhead = new THREE.SpotLight(0xfff5d8, 2.6, 16, 0.52, 0.5, 1.4);
    overhead.position.set(0, 8.2, 0.4);
    overhead.castShadow = true;
    overhead.shadow.mapSize.set(2048, 2048);
    overhead.shadow.camera.near = 1;
    overhead.shadow.camera.far = 20;
    overhead.shadow.bias = -0.0001;
    overhead.target.position.set(0, -0.2, 0);
    scene.add(overhead);
    scene.add(overhead.target);

    const rimLight = new THREE.PointLight(0x1f7a51, 7, 18, 2);
    rimLight.position.set(0, 1.8, 0);
    scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 80),
      new THREE.MeshStandardMaterial({ color: 0x010101, roughness: 1, metalness: 0 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.95;
    floor.receiveShadow = true;
    scene.add(floor);

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.15, 0.42, 80),
      new THREE.MeshStandardMaterial({ color: 0x23180f, roughness: 0.58, metalness: 0.1 }),
    );
    tableBase.position.y = -0.25;
    tableBase.castShadow = true;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.02, 2.02, 0.12, 80),
      new THREE.MeshStandardMaterial({ color: 0x0f4c31, roughness: 0.82, metalness: 0.02 }),
    );
    tableTop.position.y = 0.02;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    scene.add(tableTop);

    const tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.06, 24, 120),
      new THREE.MeshStandardMaterial({ color: 0x3a2617, roughness: 0.5, metalness: 0.18 }),
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.05;
    tableRim.castShadow = true;
    scene.add(tableRim);

    const tableGlow = new THREE.Mesh(
      new THREE.TorusGeometry(2.17, 0.05, 24, 120),
      new THREE.MeshBasicMaterial({ color: 0xf5e2b5, transparent: true, opacity: 0.18 }),
    );
    tableGlow.rotation.x = Math.PI / 2;
    tableGlow.position.y = -0.02;
    scene.add(tableGlow);

    const smokeCount = 240;
    const smokePositions = new Float32Array(smokeCount * 3);
    const smokeSeeds = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i += 1) {
      const r = 1.2 + Math.random() * 4.8;
      const a = Math.random() * Math.PI * 2;
      smokePositions[i * 3] = Math.cos(a) * r;
      smokePositions[i * 3 + 1] = -0.6 + Math.random() * 3.4;
      smokePositions[i * 3 + 2] = Math.sin(a) * r;
      smokeSeeds[i] = Math.random() * 100;
    }
    const smokeGeometry = new THREE.BufferGeometry();
    smokeGeometry.setAttribute("position", new THREE.BufferAttribute(smokePositions, 3));
    const smokeMaterial = new THREE.PointsMaterial({
      color: 0x8a8a8a,
      size: 0.08,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const smoke = new THREE.Points(smokeGeometry, smokeMaterial);
    scene.add(smoke);

    const seats = new Map<string, SeatMeshes>();

    const makeSeat = (participant: ParticipantView): SeatMeshes => {
      const group = new THREE.Group();
      const avatarRoot = new THREE.Group();
      const seed = participantSeed(participant);
      const primary = colorFor(participant);
      const accent = primary.clone().offsetHSL(0.08, 0.05, 0.08);
      const dark = primary.clone().multiplyScalar(0.24);

      const torsoSize = [0.48, 0.34, 0.34];
      const headSize = [0.38, 0.38, 0.38];
      const torso = new THREE.Mesh(
        new THREE.BoxGeometry(torsoSize[0], torsoSize[1], torsoSize[2]),
        new THREE.MeshStandardMaterial({
          color: dark,
          roughness: 0.35,
          metalness: 0.26,
          emissive: dark,
          emissiveIntensity: 0.12,
        }),
      );
      torso.position.y = -0.12;
      torso.castShadow = true;
      torso.receiveShadow = true;
      avatarRoot.add(torso);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(headSize[0], headSize[1], headSize[2]),
        new THREE.MeshStandardMaterial({
          color: primary,
          roughness: 0.3,
          metalness: 0.34,
          emissive: primary,
          emissiveIntensity: 0.18,
        }),
      );
      body.position.y = 0.2;
      body.castShadow = true;
      body.receiveShadow = true;
      avatarRoot.add(body);

      const facePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.16, 0.06),
        new THREE.MeshStandardMaterial({
          color: accent,
          roughness: 0.24,
          metalness: 0.45,
          emissive: accent,
          emissiveIntensity: 0.4,
        }),
      );
      facePlate.position.set(0, 0.2, 0.225);
      facePlate.castShadow = true;
      avatarRoot.add(facePlate);

      const shoulderRing = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.06, 0.5),
        new THREE.MeshStandardMaterial({
          color: 0x191919,
          roughness: 0.32,
          metalness: 0.5,
          emissive: dark,
          emissiveIntensity: 0.25,
        }),
      );
      shoulderRing.position.y = -0.01;
      avatarRoot.add(shoulderRing);

      if (seed % 2 === 0) {
        const crest = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.18, 0.08),
          new THREE.MeshStandardMaterial({
            color: accent,
            roughness: 0.2,
            metalness: 0.35,
            emissive: accent,
            emissiveIntensity: 0.32,
          }),
        );
        crest.position.set(0, 0.5, 0.02);
        avatarRoot.add(crest);
      } else {
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.18, 0.18),
          new THREE.MeshStandardMaterial({
            color: accent,
            roughness: 0.18,
            metalness: 0.5,
            emissive: accent,
            emissiveIntensity: 0.3,
          }),
        );
        fin.position.set(0, 0.44, 0.02);
        avatarRoot.add(fin);
      }
      group.add(avatarRoot);

      const speakerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.03, 20, 64),
        new THREE.MeshBasicMaterial({ color: 0x40d593, transparent: true, opacity: 0.2 }),
      );
      speakerRing.rotation.x = Math.PI / 2;
      speakerRing.position.y = 0.03;
      group.add(speakerRing);

      const micBadge = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        new THREE.MeshStandardMaterial({ color: participant.isMicEnabled ? 0x57c7ff : 0xff6c6c }),
      );
      micBadge.position.set(0.26, -0.2, 0.2);
      micBadge.castShadow = true;
      group.add(micBadge);

      const localHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.03, 16, 64),
        new THREE.MeshBasicMaterial({
          color: 0x7fd3ff,
          transparent: true,
          opacity: participant.isLocal ? 0.9 : 0,
        }),
      );
      localHalo.rotation.x = Math.PI / 2;
      localHalo.position.y = 0.08;
      group.add(localHalo);

      const label = seatBadgeSprite(participant);
      label.position.set(0, 1.3, 0);
      group.add(label);

      scene.add(group);
      return { group, avatarRoot, body, facePlate, speakerRing, micBadge, localHalo };
    };

    let frameId = 0;
    const clock = new THREE.Clock();
    let tableAngle = 0;
    let currentSpinSpeed = 0.06;

    const animate = () => {
      const list = participantsRef.current;
      const keys = new Set(list.map((participant) => participant.sid));

      for (const participant of list) {
        if (!seats.has(participant.sid)) {
          seats.set(participant.sid, makeSeat(participant));
        }
      }

      for (const [sid, seat] of seats.entries()) {
        if (keys.has(sid)) continue;
        scene.remove(seat.group);
        seat.group.traverse((obj: THREE.Object3D) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material instanceof THREE.Material) mesh.material.dispose();
          if (Array.isArray(mesh.material)) {
            for (const material of mesh.material) material.dispose();
          }
        });
        seats.delete(sid);
      }

      const count = Math.max(list.length, 1);
      const radius = 3.2;
      const elapsed = clock.getElapsedTime();
      const speakerCount = list.filter((participant) => participant.isSpeaking).length;
      const targetSpinSpeed = 0.2 + speakerCount * 0.5;
      currentSpinSpeed += (targetSpinSpeed - currentSpinSpeed) * 0.08;

      list.forEach((participant, index) => {
        const seat = seats.get(participant.sid);
        if (!seat) return;

        const angle = (index / count) * Math.PI * 2 + Math.PI / 2;
        seat.group.position.set(Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius);

        const bob = participant.isSpeaking ? Math.sin(elapsed * 5 + index) * 0.05 : 0;
        seat.avatarRoot.position.y = bob;
        seat.avatarRoot.rotation.y = participant.isSpeaking
          ? Math.sin(elapsed * 1.8 + index) * 0.18
          : Math.sin(elapsed * 0.6 + index) * 0.06;

        const bodyMaterial = seat.body.material as THREE.MeshStandardMaterial;
        bodyMaterial.color = colorFor(participant);
        bodyMaterial.emissiveIntensity = participant.isSpeaking ? 0.34 : 0.18;

        const facePlateMaterial = seat.facePlate.material as THREE.MeshStandardMaterial;
        facePlateMaterial.emissiveIntensity = participant.isSpeaking ? 0.95 : 0.42;

        const ringMaterial = seat.speakerRing.material as THREE.MeshBasicMaterial;
        ringMaterial.opacity = participant.isSpeaking ? 0.9 : 0.2;
        ringMaterial.color.set(participant.isSpeaking ? 0x49e8a6 : 0x2f425d);
        const ringScale = participant.isSpeaking ? 1.06 + Math.sin(elapsed * 7) * 0.06 : 1;
        seat.speakerRing.scale.setScalar(ringScale);

        const micMaterial = seat.micBadge.material as THREE.MeshStandardMaterial;
        micMaterial.color.set(participant.isMicEnabled ? 0x61cbff : 0xff7272);

        const haloMaterial = seat.localHalo.material as THREE.MeshBasicMaterial;
        haloMaterial.opacity = participant.isLocal ? 0.9 : 0;

        seat.group.lookAt(0, 0.2, 0);
      });

      tableAngle += currentSpinSpeed * 0.016;
      tableBase.rotation.y = tableAngle;
      tableTop.rotation.y = tableAngle;
      tableRim.rotation.z = tableAngle;
      tableGlow.rotation.z = tableAngle * 3.2;
      const smokePos = smoke.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < smokeCount; i += 1) {
        const baseY = smokePositions[i * 3 + 1];
        smokePos.setY(i, baseY + Math.sin(elapsed * 0.45 + smokeSeeds[i]) * 0.18);
      }
      smokePos.needsUpdate = true;
      smoke.rotation.y = elapsed * 0.03;

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();

      for (const seat of seats.values()) {
        scene.remove(seat.group);
        seat.group.traverse((obj: THREE.Object3D) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material instanceof THREE.Material) mesh.material.dispose();
          if (Array.isArray(mesh.material)) {
            for (const material of mesh.material) material.dispose();
          }
        });
      }

      smokeGeometry.dispose();
      smokeMaterial.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, []);

  return <div className="three-world" ref={hostRef} aria-label="3D roundtable world" />;
}
