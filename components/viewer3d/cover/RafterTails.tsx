"use client";

import * as THREE from "three";
import { useMemo } from "react";
import { Instances, Instance } from "@react-three/drei";
import { getMaterial } from "@/lib/scene/colors";

// Rafter tails on a wrap-kit cover. They mount to the OUTSIDE face of the front
// plate (not the gutter or the panels) and reach straight out from it, level
// with the front plate. They're cut from the same board as the wrap kit
// (2x6 or 3x8), so they're that board's size - and the side plates run out to
// the same tip with the very same end cut.
//
// The curved (cove) and diagonal (bevel) end cuts are kept for later, but tails
// are drawn square for now - see tailStyleFor.
export interface TailDims {
  widthFt: number; // thickness of the board (across the cover)
  heightFt: number; // tall face of the board
  lengthFt: number; // how far the tail reaches out from the front plate
  lipFt: number; // thickness of the thin tip
}

export function tailDims(wrapType: string): TailDims {
  if (wrapType === "3x8") return { widthFt: 3 / 12, heightFt: 8 / 12, lengthFt: 1.45, lipFt: 1.75 / 12 };
  return { widthFt: 2 / 12, heightFt: 6 / 12, lengthFt: 1.1, lipFt: 1.25 / 12 };
}

export type TailStyle = "square" | "cove" | "bevel";

// Square-cut tails for now, whatever beam end cut is picked. Flip this off to get
// the S-curve (scallop/corbel) and diagonal (beveled/mitered) cuts back.
const SQUARE_TAILS_FOR_NOW = true;

export function tailStyleFor(endCut: string): TailStyle {
  if (SQUARE_TAILS_FOR_NOW) return "square";
  return endCut === "beveled" || endCut === "mitered" ? "bevel" : "cove";
}

// Side profile of a board with the tail end cut: x = distance out from the back
// of the board (z), y = down from the top. `backFt` is the plain stretch before
// the cut begins - 0 for a tail, the length from the house wall for a side plate.
export function endCutProfile(style: TailStyle, d: TailDims, backFt = 0): THREE.Shape {
  const cut = d.lengthFt; // length of the shaped part
  const L = backFt + cut;
  const H = d.heightFt;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(L, 0);
  if (style === "square") {
    s.lineTo(L, -H);
    s.lineTo(0, -H);
    s.lineTo(0, 0);
    return s;
  }
  s.lineTo(L, -d.lipFt);
  if (style === "bevel") {
    s.lineTo(backFt + cut * 0.3, -H);
  } else {
    // Ogee: a concave sweep in from the thin lip, then a convex belly back
    // down to the full height.
    s.bezierCurveTo(backFt + cut * 0.62, -d.lipFt, backFt + cut * 0.7, -H * 0.5, backFt + cut * 0.42, -H * 0.55);
    s.bezierCurveTo(backFt + cut * 0.2, -H * 0.6, backFt + cut * 0.28, -H, backFt, -H);
  }
  s.lineTo(0, -H);
  s.lineTo(0, 0);
  return s;
}

// Extrude a profile across the cover (world x), outward = world z, centred on x.
export function extrudeEndCut(shape: THREE.Shape, thicknessFt: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thicknessFt, bevelEnabled: false, curveSegments: 10 });
  // Shape x -> world z (outward), shape y -> world y, extrusion -> world x.
  g.rotateY(-Math.PI / 2);
  g.translate(thicknessFt / 2, 0, 0);
  return g;
}

interface RafterTailsProps {
  xs: number[]; // absolute X positions
  zFt: number; // Z of the front plate's outer face - the tail starts flush here and reaches out
  heightFt: number; // Y of the tail's flat top (level with the front plate's top)
  colorName: string;
  style?: TailStyle;
  wrapType?: string;
}

// Order front-to-back is panel -> gutter -> front plate -> rafter tail — the
// rafter tail is the outermost, most forward piece, fixed to the front plate.
export default function RafterTails({ xs, zFt, heightFt, colorName, style = "square", wrapType = "2x6" }: RafterTailsProps) {
  const geometry = useMemo(() => {
    const d = tailDims(wrapType);
    return extrudeEndCut(endCutProfile(style, d), d.widthFt);
  }, [style, wrapType]);
  const material = getMaterial(colorName, { roughness: 0.6 });

  if (xs.length === 0) return null;

  return (
    <Instances limit={xs.length} geometry={geometry} material={material}>
      {xs.map((x, i) => (
        <Instance key={i} position={[x, heightFt, zFt]} />
      ))}
    </Instances>
  );
}
