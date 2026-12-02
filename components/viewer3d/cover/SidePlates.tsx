"use client";

import { getMaterial } from "@/lib/scene/colors";

// Side plate material follows the wrap kit selection — "2x6" (2" x 6") or
// "3x8" (3" x 8") — the same two options used for post plates and the front
// plate, per the "Sideplates Cut One Side" pricing line item.
const SIDE_PLATE_PROFILES: Record<string, { thicknessInches: number; heightInches: number }> = {
  "2x6": { thicknessInches: 2, heightInches: 6 },
  "3x8": { thicknessInches: 3, heightInches: 8 },
};

// Thickness of the plate board for a wrap kit (the front plate uses the same board).
export function sidePlateThicknessFt(wrapType: string): number {
  return (SIDE_PLATE_PROFILES[wrapType] ?? SIDE_PLATE_PROFILES["2x6"]).thicknessInches / 12;
}

interface SidePlatesProps {
  xLeftFt: number;
  xRightFt: number;
  projectionFt: number;
  topYFt: number; // top of the plate - level with the front plate's top
  wrapType: string;
  colorName: string;
  // How far the plate's centre sits out from the roof edge (xLeft/xRight). With a
  // side fascia the plate goes on its outside face, so it's half the fascia's
  // thickness plus half its own; 0 puts it right on the edge.
  outwardOffsetFt?: number;
}

// Not a cap sitting on top of the beam — a board that closes off the side of
// the roof, running the full projection depth. It mounts on the OUTSIDE face of
// the side fascia, the same way the front plate mounts on the outside of the
// gutter, so the two are the same height with their tops level.
export default function SidePlates({ xLeftFt, xRightFt, projectionFt, topYFt, wrapType, colorName, outwardOffsetFt = 0 }: SidePlatesProps) {
  const material = getMaterial(colorName, { roughness: 0.5 });
  const profile = SIDE_PLATE_PROFILES[wrapType] ?? SIDE_PLATE_PROFILES["2x6"];
  const heightFt = profile.heightInches / 12;
  const thicknessFt = profile.thicknessInches / 12;
  const centerY = topYFt - heightFt / 2;
  return (
    <>
      <mesh position={[xLeftFt - outwardOffsetFt, centerY, projectionFt / 2]} material={material}>
        <boxGeometry args={[thicknessFt, heightFt, projectionFt]} />
      </mesh>
      <mesh position={[xRightFt + outwardOffsetFt, centerY, projectionFt / 2]} material={material}>
        <boxGeometry args={[thicknessFt, heightFt, projectionFt]} />
      </mesh>
    </>
  );
}
