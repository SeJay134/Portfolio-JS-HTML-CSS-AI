export const core = { name: 'AI', radius: 1.65, color: 0x8067fa };
// Shared mean motion preserves the six navigation slots over repeated cycles.
const speed = 2 * Math.PI / 72;
export const planets = [
  { name: 'WEB', radius: .78, color: 0x307bff, orbit: 4.35, speed, phase: 0.25, tilt: 0.779, node: 0.45 },
  { name: 'AGENTS', radius: .66, color: 0xff8232, orbit: 4.7, speed, phase: 5.48, tilt: -0.788, node: 1.2 },
  { name: 'APPS', radius: .93, color: 0x6655ff, orbit: 4.65, speed, phase: 4.43, tilt: 0.741, node: 2.3 },
  { name: 'PYTHON', radius: .63, color: 0x19da90, orbit: 4.4, speed, phase: 3.39, tilt: -0.807, node: 0.75 },
  { name: 'RAG', radius: .51, color: 0x15cfea, orbit: 3.95, speed, phase: 2.34, tilt: 0.722, node: 1.65 },
  { name: 'AUTOMATION', radius: .77, color: 0xffcd45, orbit: 4.8, speed, phase: 1.3, tilt: -0.836, node: 2.85 }
];
