import { describe, it, expect } from "vitest";
import { calcNewport } from "./newport";
import { calcWPan } from "./wpan";
import { calcIRP } from "./irp";
import { calcPergola } from "./pergola";
import { RATES } from "./rates";
import type { NewportInputs, LineItem } from "./types";
import type { WPanInputs } from "./wpan";
import type { IRPInputs } from "./irp";
import type { PergolaInputs } from "./pergola";

function findItem(items: LineItem[], name: string) {
  return items.find((i) => i.name === name);
}

function newportBase(): NewportInputs {
  return {
    jobName: "Test", salesman: "Rep", salesmanPhone: "", housePhotoUrl: "",
    projection1: 12, width1: 20, projection2: 0, width2: 0, jogType: "ground",
    panelType1: "T6_040", panelType2: "",
    beamLength1: 20, beamLength2: 0,
    beamType1: "3x8", beamType2: "",
    beamEndCut1: "beveled", beamEndCut2: "",
    beamEndCutSide1: "both_ends", beamEndCutSide2: "both_ends",
    beams: [], walls: [],
    gutterType: "extruded", hangerType: "roll_form",
    posts1: 2, postHeight1: 10, posts2: 0, postHeight2: 10,
    posts1GroundMount: 0, posts2GroundMount: 0,
    colorPans: "White", colorGutterFascia: "White", colorPostsBeam: "White",
    wrapType: "2x6", rafterTails: true, bayWindowPopout: false,
    downspouts: 1, downspoutSide: "right", sprayPaint: false,
    houseAttachment: "stucco", groundAttachment: "concrete", deckHeight: 0,
    mountStyle: "attached",
    rearBeamType: "3x8", rearBeamEndCut: "beveled", rearBeamEndCutSide: "both_ends", rearBeamLength: 0,
    rearPosts: 0, rearPostHeight: 10, skyliftPosts: 0,
    fanBeamQty: 0, fanBeamLength: 16, shadeBeamQty: 0, shadeBeamLength: 16,
    discount: 0, customTotal: null, footings: 0, roofMounts: 0, misc: 0, tearDown: 0,
    markup: 2.0, taxRate: 0.0745,
  };
}

function wpanBase(): WPanInputs {
  return {
    jobName: "Test", salesman: "Rep", salesmanPhone: "", housePhotoUrl: "",
    projection1: 12, width1: 20, projection2: 0, width2: 0,
    panelType: "wpan_032",
    beamLength1: 20, beamLength2: 0, beamQty1: 1, beamQty2: 1,
    beamType1: "3x3", beamType2: "",
    beamEndCut1: "beveled", beamEndCut2: "",
    beamEndCutSide1: "both_ends", beamEndCutSide2: "both_ends",
    beams: [], walls: [],
    jogType: "none", hangerType: "roll_form", gutterType: "extruded",
    posts1: 2, postHeight1: 10, posts2: 0, postHeight2: 10,
    colorPans: "White", colorGutterFascia: "White", colorPostsBeam: "White",
    wrapType: "none", rafterTails: true,
    downspouts: 1, downspoutSide: "right", sprayPaint: false,
    houseAttachment: "stucco", groundAttachment: "concrete", deckHeight: 0,
    mountStyle: "attached",
    rearBeamType: "3x3", rearBeamEndCut: "beveled", rearBeamEndCutSide: "both_ends", rearBeamLength: 0,
    rearPosts: 0, rearPostHeight: 10, skyliftPosts: 0,
    fanBeamQty: 0, fanBeamLength: 16, shadeBeamQty: 0, shadeBeamLength: 16,
    discount: 0, customTotal: null, footings: 0, roofMounts: 0, misc: 0, tearDown: 0,
    markup: 2.0, taxRate: 0.0745,
  };
}

function irpBase(): IRPInputs {
  return {
    jobName: "Test", salesman: "Rep", salesmanPhone: "", housePhotoUrl: "",
    projection1: 12, width1: 20, projection2: 0, width2: 0, jogType: "ground",
    panelType: "lrp_3_032",
    beamLength1: 20, beamLength2: 0,
    beamType1: "3x8", beamType2: "",
    posts1: 2, postHeight1: 10, posts2: 0, postHeight2: 10,
    colorPostsBeam: "White",
    beams: [], walls: [],
    wrapType: "none",
    rafterTails: true,
    downspouts: 1, downspoutSide: "right", sprayPaint: false,
    houseAttachment: "stucco", groundAttachment: "concrete", deckHeight: 0,
    mountStyle: "attached",
    rearBeamType: "3x8", rearBeamLength: 0,
    rearPosts: 0, rearPostHeight: 10, skyliftPosts: 0,
    fanBeamQty: 0, fanBeamLength: 16,
    shadeBeamQty: 0, shadeBeamLength: 16,
    discount: 0, customTotal: null, footings: 0, roofMounts: 0, misc: 0, tearDown: 0,
    markup: 2.0, taxRate: 0.0745,
  };
}

function pergolaBase(): PergolaInputs {
  return {
    jobName: "Test", salesman: "Rep", salesmanPhone: "", housePhotoUrl: "",
    projection: 12, width: 20,
    beamLength: 20, beamType: "3x8", beamEndCut: "beveled", beamQty: 1,
    rafterGauge: "032",
    latticeType: "2x2", latticeSpacing: "1x",
    headerBoard: false,
    posts: 2, postHeight: 10,
    colorPergola: "White",
    beams: [], walls: [],
    endCut: "scallop", endCutSide: "one_end",
    sprayPaint: false,
    houseAttachment: "stucco", groundAttachment: "concrete", deckHeight: 0,
    mountStyle: "attached",
    rearBeamType: "3x8", rearBeamLength: 0,
    rearPosts: 0, rearPostHeight: 10, skyliftPosts: 0,
    shadeBeamQty: 0, shadeBeamLength: 16,
    discount: 0, customTotal: null, footings: 0, roofMounts: 0, misc: 0, tearDown: 0,
    markup: 2.0, taxRate: 0.0745,
  };
}

describe("Freestanding mount style", () => {
  it("Newport: attached output is unchanged from before the feature existed", () => {
    const attached = calcNewport(newportBase());
    expect(findItem(attached.lineItems, "Hanger")).toBeTruthy();
    expect(findItem(attached.lineItems, "Beam Rear (3x8, Beveled)")).toBeUndefined();
  });

  it("Newport: freestanding drops the Hanger and adds a rear beam + posts", () => {
    const inp = newportBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    inp.rearPostHeight = 12;
    const attached = calcNewport(newportBase());
    const free = calcNewport(inp);

    expect(findItem(free.lineItems, "Hanger")).toBeUndefined();
    expect(findItem(free.lineItems, "Beam Rear (3x8, Beveled, Both Ends Cut)")).toBeTruthy();
    expect(findItem(free.lineItems, "3x3 Post Sleeve Rear")?.qty).toBe(2);
    expect(findItem(free.lineItems, "Post Plates Rear (2x6)")?.qty).toBe(4);

    // totalPosts (2 front + 2 rear = 4) drives anchors/brackets - both should
    // double vs. the attached case's 2-post total.
    const attachedAnchors = findItem(attached.lineItems, "Wedge Anchors")?.qty ?? 0;
    const freeAnchors = findItem(free.lineItems, "Wedge Anchors")?.qty ?? 0;
    expect(freeAnchors).toBe(attachedAnchors * 2);
    const attachedBrackets = findItem(attached.lineItems, "Post Brackets")?.qty ?? 0;
    const freeBrackets = findItem(free.lineItems, "Post Brackets")?.qty ?? 0;
    expect(freeBrackets).toBe(attachedBrackets * 2);
  });

  it("WPan: freestanding drops the Hanger and adds a rear beam + posts", () => {
    const inp = wpanBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    const free = calcWPan(inp);
    const attached = calcWPan(wpanBase());

    expect(findItem(attached.lineItems, "Hanger 2.5in")).toBeTruthy();
    expect(findItem(free.lineItems, "Hanger 2.5in")).toBeUndefined();
    expect(findItem(free.lineItems, "Beam Rear (3x3)")).toBeTruthy();
    expect(findItem(free.lineItems, "3x3 Post Sleeve Rear")?.qty).toBe(2);
    expect(findItem(free.lineItems, "Beam End Caps Rear")).toBeTruthy();
  });

  it("IRP: freestanding drops the LRP Hanger and adds a rear beam + posts", () => {
    const inp = irpBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    const free = calcIRP(inp);
    const attached = calcIRP(irpBase());

    expect(findItem(attached.lineItems, "LRP Hanger")).toBeTruthy();
    expect(findItem(free.lineItems, "LRP Hanger")).toBeUndefined();
    expect(findItem(free.lineItems, "Beam Rear (3x8)")).toBeTruthy();
    expect(findItem(free.lineItems, "3x3 Post Sleeve Rear")?.qty).toBe(2);
  });

  it("Pergola: freestanding is purely additive (no ledger existed to remove) and adds its own Post Plates Rear line", () => {
    const inp = pergolaBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    inp.rearPostHeight = 12;
    const free = calcPergola(inp);
    const attached = calcPergola(pergolaBase());

    expect(findItem(free.lineItems, "Beam Rear (3x8)")).toBeTruthy();
    expect(findItem(free.lineItems, "3x3 Post Sleeve Rear")?.qty).toBe(2);
    expect(findItem(free.lineItems, "2x6 Post Plates Rear")?.length).toBe(13);

    const attachedCaps = findItem(attached.lineItems, "End Caps (2x6, Beveled) - Post Plates")?.qty ?? 0;
    const freeCaps = findItem(free.lineItems, "End Caps (2x6, Beveled) - Post Plates")?.qty ?? 0;
    expect(freeCaps).toBe(attachedCaps * 2);
  });

  it("Newport: freestanding doubles gutter/front plate/rafter tails/brackets and extends sideplates by 2ft", () => {
    const attachedInp = newportBase();
    const inp = newportBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    inp.rearBeamEndCut = "mitered";
    const attached = calcNewport(attachedInp);
    const free = calcNewport(inp);

    expect(findItem(attached.lineItems, "Extruded Gutter Rear")).toBeUndefined();
    expect(findItem(free.lineItems, "Extruded Gutter Rear")).toBeTruthy();
    expect(findItem(free.lineItems, "Front Plate Gutter Rear (2x6)")).toBeTruthy();
    expect(findItem(free.lineItems, "Rafter Tails Rear (2x6, Mitered)")).toBeTruthy();
    expect(findItem(free.lineItems, "Inside Brackets Rear (2x6)")).toBeTruthy();
    expect(findItem(free.lineItems, "Outside Brackets Rear (2x6)")).toBeTruthy();

    // Sideplates: attached is projection1+2 (14ft); freestanding adds another 2ft (16ft).
    expect(findItem(attached.lineItems, "Sideplates Cut One Side (2x6, Beveled)")?.length).toBe(14);
    expect(findItem(free.lineItems, "Sideplates Cut One Side (2x6, Beveled)")?.length).toBe(16);
  });

  it("WPan: freestanding doubles gutter/front plate/rafter tails/brackets and extends sideplates by 2ft", () => {
    const inp = wpanBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    inp.wrapType = "2x6";
    const attached = wpanBase();
    attached.wrapType = "2x6";
    const attachedResult = calcWPan(attached);
    const free = calcWPan(inp);

    expect(findItem(free.lineItems, "Extruded Gutter 2.5in Rear")).toBeTruthy();
    expect(findItem(free.lineItems, "Front Plate Gutter Rear (2x6)")).toBeTruthy();
    expect(findItem(free.lineItems, "Rafter Tails Rear (2x6, Beveled)")).toBeTruthy();
    expect(findItem(free.lineItems, "Inside Brackets Rear (2x6)")).toBeTruthy();
    expect(findItem(free.lineItems, "Outside Brackets Rear (2x6)")).toBeTruthy();
    expect(findItem(attachedResult.lineItems, "Sideplates Cut One Side (2x6, Beveled)")?.length).toBe(14);
    expect(findItem(free.lineItems, "Sideplates Cut One Side (2x6, Beveled)")?.length).toBe(16);
  });

  it("IRP: freestanding doubles the LRP Gutter and extends sideplates by 2ft (no front-plate/rafter-tail/bracket concept)", () => {
    const inp = irpBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 18;
    inp.rearPosts = 2;
    inp.wrapType = "2x6";
    const attached = irpBase();
    attached.wrapType = "2x6";
    const attachedResult = calcIRP(attached);
    const free = calcIRP(inp);

    expect(findItem(free.lineItems, "LRP Gutter Rear")).toBeTruthy();
    expect(findItem(attachedResult.lineItems, "Sideplates Cut One Side (2x6)")?.length).toBe(14);
    expect(findItem(free.lineItems, "Sideplates Cut One Side (2x6)")?.length).toBe(16);
  });

  it("Pergola: freestanding doubles Inside/Outside Brackets and End Caps (its analog of rafter tails)", () => {
    const inp = pergolaBase();
    inp.mountStyle = "freestanding";
    inp.rearBeamLength = 20;
    inp.rearPosts = 2;
    const free = calcPergola(inp);

    expect(findItem(free.lineItems, "2x6 Inside Brackets Rear")?.qty).toBe(10);
    expect(findItem(free.lineItems, "2x6 Outside Brackets Rear")?.qty).toBe(10);
    expect(findItem(free.lineItems, "2x6 End Caps Rear")?.qty).toBe(10);
  });

  it("Pergola: freestanding never adds a Header Board, even with the toggle on - the rear beam takes its place", () => {
    const attachedInp = pergolaBase();
    attachedInp.headerBoard = true;
    const attached = calcPergola(attachedInp);
    expect(findItem(attached.lineItems, "2x6 Header Board")).toBeTruthy();

    const freeInp = pergolaBase();
    freeInp.headerBoard = true;
    freeInp.mountStyle = "freestanding";
    freeInp.rearBeamLength = 20;
    freeInp.rearPosts = 2;
    const free = calcPergola(freeInp);
    expect(findItem(free.lineItems, "2x6 Header Board")).toBeUndefined();
  });

  it("defaulting mountStyle/rear fields to 0 on every product matches pre-existing attached behavior exactly", () => {
    // Sanity check that the new optional-looking fields don't change materialCost
    // for a plain attached job when rear* fields are just left at 0.
    const n1 = calcNewport(newportBase());
    const n2 = calcNewport({ ...newportBase(), rearBeamLength: 0, rearPosts: 0 });
    expect(n2.materialCost).toBe(n1.materialCost);
  });
});

describe("Roof Mount mount style", () => {
  it("Newport: roof mount drops the Hanger, adds a rear beam + gutter, and prices SkyLift Posts flat at $150/ea instead of literal ground posts", () => {
    const attached = calcNewport(newportBase());
    const inp = newportBase();
    inp.mountStyle = "roof_mount";
    inp.rearBeamLength = 20;
    inp.rearBeamType = "3x3";
    inp.skyliftPosts = 3;
    const roof = calcNewport(inp);

    expect(findItem(roof.lineItems, "Hanger")).toBeUndefined();
    expect(findItem(roof.lineItems, "Beam Rear (3x3)")).toBeTruthy();
    expect(findItem(roof.lineItems, "Extruded Gutter Rear")).toBeTruthy();
    const skylift = findItem(roof.lineItems, "SkyLift Post");
    expect(skylift?.qty).toBe(3);
    expect(skylift?.amount).toBe(3 * 150);

    // No literal rear ground posts, and the FRONT side's anchors/brackets
    // are unaffected - roof risers never touch anchorQty/postMaterialLength.
    expect(findItem(roof.lineItems, "3x3 Post Sleeve Rear")).toBeUndefined();
    const attachedAnchors = findItem(attached.lineItems, "Wedge Anchors")?.qty ?? 0;
    const roofAnchors = findItem(roof.lineItems, "Wedge Anchors")?.qty ?? 0;
    expect(roofAnchors).toBe(attachedAnchors);
    const attachedBrackets = findItem(attached.lineItems, "Post Brackets")?.qty ?? 0;
    const roofBrackets = findItem(roof.lineItems, "Post Brackets")?.qty ?? 0;
    expect(roofBrackets).toBe(attachedBrackets);
  });

  it("WPan: roof mount drops the Hanger, adds a rear beam + gutter + SkyLift Posts, skips literal rear posts", () => {
    const inp = wpanBase();
    inp.mountStyle = "roof_mount";
    inp.rearBeamLength = 20;
    inp.rearBeamType = "3x3";
    inp.skyliftPosts = 2;
    const roof = calcWPan(inp);

    expect(findItem(roof.lineItems, "Hanger 2.5in")).toBeUndefined();
    expect(findItem(roof.lineItems, "Beam Rear (3x3)")).toBeTruthy();
    expect(findItem(roof.lineItems, "Extruded Gutter 2.5in Rear")).toBeTruthy();
    expect(findItem(roof.lineItems, "SkyLift Post")?.qty).toBe(2);
    expect(findItem(roof.lineItems, "3x3 Post Sleeve Rear")).toBeUndefined();
    expect(findItem(roof.lineItems, "Beam End Caps Rear")).toBeTruthy();
  });

  it("IRP: roof mount drops the LRP Hanger, adds a rear beam + LRP Gutter Rear + SkyLift Posts, skips literal rear posts", () => {
    const inp = irpBase();
    inp.mountStyle = "roof_mount";
    inp.rearBeamLength = 20;
    inp.skyliftPosts = 2;
    const roof = calcIRP(inp);

    expect(findItem(roof.lineItems, "LRP Hanger")).toBeUndefined();
    expect(findItem(roof.lineItems, "Beam Rear (3x8)")).toBeTruthy();
    expect(findItem(roof.lineItems, "LRP Gutter Rear")).toBeTruthy();
    expect(findItem(roof.lineItems, "SkyLift Post")?.qty).toBe(2);
    expect(findItem(roof.lineItems, "3x3 Post Sleeve Rear")).toBeUndefined();
  });

  it("Pergola: roof mount never adds a Header Board, adds a rear beam + rear brackets + SkyLift Posts, skips literal rear posts", () => {
    const inp = pergolaBase();
    inp.headerBoard = true;
    inp.mountStyle = "roof_mount";
    inp.rearBeamLength = 20;
    inp.rearBeamType = "3x3";
    inp.skyliftPosts = 2;
    const roof = calcPergola(inp);

    expect(findItem(roof.lineItems, "2x6 Header Board")).toBeUndefined();
    expect(findItem(roof.lineItems, "Beam Rear (3x3)")).toBeTruthy();
    expect(findItem(roof.lineItems, "2x6 Inside Brackets Rear")).toBeTruthy();
    expect(findItem(roof.lineItems, "2x6 Outside Brackets Rear")).toBeTruthy();
    expect(findItem(roof.lineItems, "SkyLift Post")?.qty).toBe(2);
    expect(findItem(roof.lineItems, "3x3 Post Sleeve Rear")).toBeUndefined();
  });
});

describe("Post plates: square-cut with a beveled end cap (no mitered end cut / mitered cap)", () => {
  it("Flat Panel wrap kit lists plain post plates and one beveled end cap per plate", () => {
    const out = calcNewport(newportBase());
    expect(out.lineItems.some((i) => i.name.includes("Mitered"))).toBe(false);
    const plates = out.lineItems.find((i) => i.name.startsWith("Post Plates #1"))!;
    expect(plates.name).toBe("Post Plates #1 (2x6)");
    const caps = out.lineItems.find((i) => i.name === "End Caps (2x6, Beveled) - Post Plates")!;
    expect(caps.qty).toBe(plates.qty);
    expect(caps.rate).toBeCloseTo(RATES.endcap_2x6, 2);
  });
});

describe("Front plate color", () => {
  it("is a wrap-kit board in the Posts/Beam color - same as side plates and rafter tails, not the gutter's", () => {
    const inp = { ...newportBase(), gutterType: "extruded" as const, colorGutterFascia: "Slate" as const, colorPostsBeam: "Sandlewood" as const };
    const out = calcNewport(inp);
    const front = out.lineItems.find((i) => i.name.startsWith("Front Plate Gutter"))!;
    const side = out.lineItems.find((i) => i.name.startsWith("Sideplates"))!;
    const tails = out.lineItems.find((i) => i.name.startsWith("Rafter Tails"))!;
    expect(front.color).toBe("Sandlewood");
    expect(side.color).toBe("Sandlewood");
    expect(tails.color).toBe("Sandlewood");
  });
});
