"use client";

import { useMemo } from "react";
import { getMaterial } from "@/lib/scene/colors";
import { endCutProfile, extrudeEndCut, tailDims, type TailStyle } from "./RafterTails";

// Side plate material follows the wrap kit selection — "2x6" (2" x 6") or
// "3x8" (3" x 8") — the same board as the post plates, front plate and rafter
// tails, per the "Sideplates Cut One Side" pricing line item.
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
  tailStartZFt: number; // house wall to where the rafter tails start (the front plate's outer face)
  topYFt: number; // top of the plate - level with the front plate's top
  wrapType: string;
  colorName: string;
  tailStyle?: TailStyle; // end cut - the same as the rafter tails
  // How far the plate's centre sits out from the roof edge (xLeft/xRight). With a
  // side fascia the plate goes on its outside face, so it's half the fascia's
  // thickness plus half its own; 0 puts it right on the edge.
  outwardOffsetFt?: number;
}

// Not a cap sitting on top of the beam — a board that closes off the side of
// the roof. It mounts on the OUTSIDE face of the side fascia, the same way the
// front plate mounts on the outside of the gutter, so the two are the same
// height with their tops level. It runs from the house wall out past the front
// of the roof, just like the rafter tails, and is cut with the same end.
export default function SidePlates({
  xLeftFt, xRightFt, tailStartZFt, topYFt, wrapType, colorName, tailStyle = "square", outwardOffsetFt = 0,
}: SidePlatesProps) {
  const material = getMaterial(colorName, { roughness: 0.5 });
  const thicknessFt = sidePlateThicknessFt(wrapType);
  const geometry = useMemo(() => {
    const d = tailDims(wrapType);
    // The cut starts where the rafter tails start, so the plate ends at the same tip.
    return extrudeEndCut(endCutProfile(tailStyle, d, Math.max(tailStartZFt, 0)), thicknessFt);
  }, [tailStyle, wrapType, tailStartZFt, thicknessFt]);
  return (
    <>
      <mesh position={[xLeftFt - outwardOffsetFt, topYFt, 0]} geometry={geometry} material={material} />
      <mesh position={[xRightFt + outwardOffsetFt, topYFt, 0]} geometry={geometry} material={material} />
    </>
  );
}
