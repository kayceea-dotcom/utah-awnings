// Beam/post pricing logic shared across product calculators (Newport, Modern,
// IRP/LRP). Keeping this in one place means a fix made for one product
// (real stock lengths, I-beam rates, etc.) automatically applies to the
// others instead of silently drifting out of sync.

import { RATES } from "./rates";
import type { LineItem, WallConfig } from "./types";

export function li(
  name: string, qty: number, length: number, rate: number,
  unit = "", color = "", displayLength?: number
): LineItem {
  return { name, qty, length, unit, rate, amount: qty * (length || 1) * rate, color, displayLength };
}

// What fastens the cover's house-side hardware into the wall. Lag screws go
// into siding/stucco/framing, but brick can't take them - it gets anchors
// instead, same count. Only when actually attached to the house: freestanding
// and roof mount have no house wall, so they keep the lags they always had.
export function houseFastenerItem(houseAttachment: string, attachedToHouse: boolean, qty: number): LineItem {
  return houseAttachment === "brick" && attachedToHouse
    ? li("Brick Anchors", qty, 0, RATES.anchor_brick)
    : li("Lag Screws", qty, 0, RATES.lag_screw);
}

// Strips positional labels ("#1", "#2", "Rear") off a line item name so two
// rows for the same physical material - e.g. "Beam #1 (3x8, Beveled)" (front)
// and "Beam Rear (3x8, Beveled)" - collapse to the same grouping key. The
// spec in parens (beam type, end cut, board size, etc.) is left untouched,
// so this only ever unifies things that were already the same product.
function canonicalizeLineName(name: string): string {
  return name
    .replace(/\s#\d+(?=\s|\(|$)/, "")
    .replace(/\bRear\b\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Combines material-list rows that are the exact same purchasable item -
// same spec (via the canonical name), length, rate, unit and color - into
// one row with the quantities summed, so an order sheet doesn't show a
// front and a rear line for what's really just "2 of the same board". Rows
// with nothing to merge with keep their original (non-canonicalized) name;
// only an actual merge renames the row to the shared canonical form.
export function consolidateLineItems(items: LineItem[]): LineItem[] {
  const groups = new Map<string, LineItem[]>();
  const order: string[] = [];
  for (const item of items) {
    const key = [
      canonicalizeLineName(item.name),
      item.displayLength ?? item.length,
      item.rate, item.unit, item.color ?? "",
    ].join("|");
    if (!groups.has(key)) { groups.set(key, []); order.push(key); }
    groups.get(key)!.push(item);
  }
  return order.map((key) => {
    const group = groups.get(key)!;
    if (group.length === 1) return group[0];
    return {
      ...group[0],
      name: canonicalizeLineName(group[0].name),
      qty: group.reduce((s, i) => s + i.qty, 0),
      amount: group.reduce((s, i) => s + i.amount, 0),
    };
  });
}

export interface PricingSummaryOpts {
  taxRate: number;
  discount: number;
  footings: number;
  roofMounts: number;
  misc: number;
  tearDown: number;
  markup: number;
  // A rep-typed override for the final Total Job Sale (e.g. to land on a
  // round number for a cash job) - null means "use the auto-calculated
  // total". See customTotalAdjustment below for how this stays consistent
  // with commission.
  customTotal: number | null;
}

export interface PricingSummary {
  materialCost: number;
  taxes: number;
  totalMaterials: number;
  footings: number;
  roofMounts: number;
  misc: number;
  tearDown: number;
  subtotal: number;
  markup: number;
  ccFee: number;
  discount: number;
  totalJobSale: number;
  totalProfit: number;
  // totalJobSale minus what the auto-calculated (rounded) total would have
  // been without a customTotal override - 0 when no override is set. Added
  // to the commission basis in commissionBasisPrice so overriding the final
  // price shifts commission by the same real dollar amount, whichever way
  // the rep rounded.
  customTotalAdjustment: number;
}

// Turns a material cost total into the rest of the pricing breakdown (taxes,
// footings/roof mounts/misc/tear down, markup, credit-card fee, discount).
// Same formula for every product - pulled out so the quote builder can
// re-run it against a manually-edited material list without duplicating
// this math, not just so the 4 calculators stay in sync with each other.
//
// Discount is a flat $ amount taken off the final Total Job Sale (after markup
// and CC fee), not off the material cost - so it reduces the customer's price
// and the recorded profit by exactly the same dollar amount, dollar for dollar.
export function finalizePricing(materialCost: number, opts: PricingSummaryOpts): PricingSummary {
  const taxes = materialCost * opts.taxRate;
  const totalMaterials = materialCost + taxes;
  const subtotal = totalMaterials + opts.footings + opts.roofMounts + opts.misc + opts.tearDown;
  const preSaleTotal = subtotal * opts.markup;
  const ccFee = preSaleTotal * RATES.CC_FEE_RATE / (1 - RATES.CC_FEE_RATE);
  // Rounded up to a whole dollar so cash/check jobs land on a clean number
  // by default - a customTotal override (if set) replaces this outright.
  const autoTotalJobSale = Math.ceil(preSaleTotal + ccFee - opts.discount);
  const totalJobSale = opts.customTotal ?? autoTotalJobSale;
  const customTotalAdjustment = totalJobSale - autoTotalJobSale;
  const totalProfit = totalJobSale - subtotal;
  return {
    materialCost, taxes,
    totalMaterials,
    footings: opts.footings,
    roofMounts: opts.roofMounts,
    misc: opts.misc,
    tearDown: opts.tearDown,
    subtotal, markup: opts.markup, ccFee,
    discount: opts.discount,
    totalJobSale, totalProfit, customTotalAdjustment,
  };
}

// The price commission is actually calculated against - preSaleTotal (the
// markup applied to subtotal), before the CC fee is layered on top and
// before a Check/Cash "discount" (which only exists to cancel that fee back
// out) is subtracted. This makes commission identical whether the customer
// pays by card or check/cash - the fee (and waiving it) never touches it.
// A real discount ($200/$600/Custom) DOES reduce it, dollar for dollar,
// since that's an actual price concession - and so does a customTotal
// override, which is really just a discount (or premium) expressed as
// "make the total exactly $X" instead of "take off $Y".
export function commissionBasisPrice(result: PricingSummary, isCashDiscount: boolean): number {
  const preSaleTotal = result.subtotal * result.markup;
  const base = isCashDiscount ? preSaleTotal : preSaleTotal - result.discount;
  return base + result.customTotalAdjustment;
}

// Real supplier stock lengths (not a uniform step) — smallest one that fits. 4/8ft
// pieces are cut-offs the supplier still stocks (e.g. the 8ft left over cutting a
// 16ft piece off a 24ft steel beam), not a separate short product line. Does NOT
// apply to roll form gutter — see rollFormGutterPieces below.
const STOCK_LENGTHS = [4, 8, 16, 20, 24, 32, 40, 48, 60, 72, 80];
export function nextStockLength(ft: number): number {
  return STOCK_LENGTHS.find((len) => ft <= len) ?? STOCK_LENGTHS[STOCK_LENGTHS.length - 1];
}

// Roll form gutter only comes in one stock length - 30ft (there's no 36ft
// stock option) - so a run longer than 30ft needs multiple whole 30ft
// pieces, not a single longer custom-cut length.
const ROLL_FORM_GUTTER_LENGTH = 30;
export function rollFormGutterPieces(neededFt: number): { qty: number; length: number } {
  return { qty: Math.max(1, Math.ceil(neededFt / ROLL_FORM_GUTTER_LENGTH)), length: ROLL_FORM_GUTTER_LENGTH };
}

// Extruded side fascia stock only goes up to 24ft. Up to a 12ft projection, one
// piece covers both sides (cut in half) — 8ft -> one 16ft piece, 10ft -> one 20ft,
// 12ft -> one 24ft. Past 12ft, a single piece can't cover both cuts anymore, so it's
// back to 2 separate pieces, each its own stock length. The 1-piece/2-piece decision
// is always based on the raw projection - only the resulting cut length gets the
// extra allowance, applied per side (so the 1-piece case, which yields 2 finished
// pieces off one board, gets 2x the allowance baked in).
//
// `extraPerSideFt` is a cut-to-fit allowance added past the projection before
// rounding to a stock length. Extruded fascia doesn't need one explicitly - stock
// rounding already leaves a few inches of slack. 2x6 (roll form gutter) does, since
// it's ordered with a flat 1ft allowance regardless of where the projection lands.
export function fasciaQtyLen(maxProjection: number, extraPerSideFt = 0): { qty: number; length: number } {
  if (maxProjection <= 12) {
    return { qty: 1, length: nextStockLength(2 * (maxProjection + extraPerSideFt)) };
  }
  return { qty: 2, length: nextStockLength(maxProjection + extraPerSideFt) };
}

// 2.5in extruded gutter/side fascia are only sold in 16'/20'/24' stock pieces
// (not cut to order like roll form or the general stock-length ladder above).
// A run up to 24ft needs just one piece (whichever tier covers it); a longer
// run needs two pieces combined - whichever 2-piece combination (repeats
// allowed) has the SMALLEST total length that still covers the run, so the
// least material gets bought rather than just doubling up on the largest
// size every time. E.g. 28ft -> two 16ft pieces (32ft, the shortest 2-piece
// combo that covers 28), 35ft -> a 16+20 (36ft), 42ft -> a 20+24 (44ft,
// since 16+24=40 falls just short of 42). A run beyond the longest possible
// 2-piece combo (48ft) falls back to that combo - the same "cap at the
// largest tier" simplification LRP's own tiers already make, just extended
// to two pieces instead of one.
const EXTRUDED_STOCK_TIERS = [16, 20, 24];

// At a 12ft projection, one 24ft piece cut in half leaves zero slack on either
// side - too tight in practice - so 12ft and up buys two separate pieces (two
// 16ft at exactly 12ft) instead. Only applies to the extruded/DuraKing stock-
// piece fascia below, not the 2x6 board fascia in fasciaQtyLen.
const ONE_PIECE_FASCIA_MAX_PROJECTION_FT = 12;

// Screws are only sold in bags of 100, so a quantity has to round up to the
// next full bag.
export function roundUpToBag(qty: number, bagSize = 100): number {
  return Math.ceil(qty / bagSize) * bagSize;
}

// Downspouts only come in 10' pieces. A post taller than 8' (once the elbows
// and the run out to the post are accounted for) needs a second piece per
// downspout.
export const DOWNSPOUT_ONE_PIECE_MAX_POST_FT = 8;
export function downspoutPieceQty(downspouts: number, postHeights: number[]): number {
  const tall = postHeights.some((h) => h > DOWNSPOUT_ONE_PIECE_MAX_POST_FT);
  return downspouts * (tall ? 2 : 1);
}

// Flashing is sold in 10' pieces and each piece has to overlap the next a
// little, so one piece per 9' of hanger.
export const FLASHING_COVER_FT = 9;
export function flashingQty(hangerFt: number): number {
  return hangerFt > 0 ? Math.ceil(hangerFt / FLASHING_COVER_FT) : 0;
}

// Per-panel fasteners: 6 of the #8x1/2 and 2 of the #14x1, bagged by 100.
export const PAN_SCREWS_8X05_PER_PANEL = 6;
export const PAN_SCREWS_14X1_PER_PANEL = 2;

// Pan clips: with no beam on the job nothing else holds the panels down, so
// the clip count doubles.
export function panClipQty(baseQty: number, hasBeam: boolean): number {
  return hasBeam ? baseQty : baseQty * 2;
}

export function extrudedStockPieces(neededFt: number): number[] {
  const singleFit = EXTRUDED_STOCK_TIERS.find((t) => neededFt <= t);
  if (singleFit) return [singleFit];
  let best: [number, number] = [24, 24];
  let bestSum = 48;
  for (const a of EXTRUDED_STOCK_TIERS) {
    for (const b of EXTRUDED_STOCK_TIERS) {
      const sum = a + b;
      if (sum >= neededFt && sum < bestSum) { best = [a, b]; bestSum = sum; }
    }
  }
  return best;
}
export function extrudedGutterRateForFt(stockFt: number): number {
  return stockFt === 16 ? RATES.gutter_extruded_16 : stockFt === 20 ? RATES.gutter_extruded_20 : RATES.gutter_extruded_24;
}
function extrudedFasciaRateForFt(stockFt: number): number {
  return stockFt === 16 ? RATES.fascia_extruded_16 : stockFt === 20 ? RATES.fascia_extruded_20 : RATES.fascia_extruded_24;
}

// DuraKing is 4in tall (vs Tri-V's 2.5in extruded line above) - its own
// gutter/fascia product, same 16'/20'/24' stock-piece pattern.
export function durakingGutterRateForFt(stockFt: number): number {
  return stockFt === 16 ? RATES.duraking_gutter_16 : stockFt === 20 ? RATES.duraking_gutter_20 : RATES.duraking_gutter_24;
}
function durakingFasciaRateForFt(stockFt: number): number {
  return stockFt === 16 ? RATES.duraking_fascia_16 : stockFt === 20 ? RATES.duraking_fascia_20 : RATES.duraking_fascia_24;
}

// Same 1-piece-cut-in-half-for-both-sides (projection under 12ft) vs 2-separate-
// pieces split as fasciaQtyLen, but priced off the 16'/20'/24' stock tiers
// instead of the general ladder, since extruded side fascia is only sold in
// those 3 sizes. `stockFt` is exposed for the material list's Len column,
// since amount is now qty x rate (a flat piece price), not qty x length x rate.
// Unlike the gutter above, this stays capped at a single 24ft piece per side
// rather than combining two stock pieces - a projection deep enough to need
// that (over 24ft on its own, or over 12ft doubled) is rare enough it hasn't
// come up; flag it if a job ever actually needs one.
export function extrudedFasciaQtyRate(maxProjection: number): { qty: number; rate: number; stockFt: number } {
  const isOnePiece = maxProjection < ONE_PIECE_FASCIA_MAX_PROJECTION_FT;
  const neededFt = isOnePiece ? 2 * maxProjection : maxProjection;
  const stockFt = EXTRUDED_STOCK_TIERS.find((t) => neededFt <= t) ?? 24;
  return { qty: isOnePiece ? 1 : 2, rate: extrudedFasciaRateForFt(stockFt), stockFt };
}

// Same shape as extrudedFasciaQtyRate above, priced off DuraKing's own fascia tiers.
export function durakingFasciaQtyRate(maxProjection: number): { qty: number; rate: number; stockFt: number } {
  const isOnePiece = maxProjection < ONE_PIECE_FASCIA_MAX_PROJECTION_FT;
  const neededFt = isOnePiece ? 2 * maxProjection : maxProjection;
  const stockFt = EXTRUDED_STOCK_TIERS.find((t) => neededFt <= t) ?? 24;
  return { qty: isOnePiece ? 1 : 2, rate: durakingFasciaRateForFt(stockFt), stockFt };
}

// DuraKing hanger: plain Hanger, J-Hanger (both 20'/24' stock pieces sized to
// the run), or A-Rail (same physical 10ft A-Rail used everywhere else).
export function durakingHangerRate(hangerType: string, hangerLen: number): number {
  if (hangerType === "a_rail") return RATES.hanger_a_rail_10;
  const tier20 = hangerLen <= 20;
  if (hangerType === "duraking_j_hanger") return tier20 ? RATES.duraking_j_hanger_20 : RATES.duraking_j_hanger_24;
  return tier20 ? RATES.duraking_hanger_20 : RATES.duraking_hanger_24;
}

// "double_3x8" is two 3x8 beams mounted to the front and back of the posts
// (instead of one beam sitting on top) to get more span between posts - not a
// distinct catalog rate, just 2x a single 3x8 beam's material/insert/endcap -
// so it's ordered as two pieces (beamPieces below) at the plain 3x8 rates,
// not as one line at a doubled price.
// "3x8_no_insert" is a plain 3x8 beam ordered without its steel insert (same
// beam material and end cap - only the insert itself is skipped).

// Beam material rate depends on the selected beam type. "none" (no beam at
// all - the front gutter is what's structural instead) prices at $0, no
// physical beam purchased.
export function beamPieces(beamType: string): number {
  return beamType === "double_3x8" ? 2 : 1;
}

export function beamMaterialRate(beamType: string): number {
  if (beamType === "none") return 0;
  if (beamType === "double_3x8") return RATES.beam_3x8;
  if (beamType === "3x3") return RATES.beam_3x3;
  if (beamType === "4_i_beam") return RATES.beam_4_i_beam;
  if (beamType === "7_i_beam") return RATES.beam_7_i_beam;
  return RATES.beam_3x8;
}

// Only 3x3/3x8 beams take a steel insert — I-beams are solid, no insert needed,
// and "3x8_no_insert" opts out of it on purpose (falls through to the 0 default).
// "none" falls through the same way - no beam, no insert.
export function steelInsertRate(beamType: string): number {
  if (beamType === "double_3x8") return RATES.steel_3x8_14ga_ft;
  if (beamType === "3x3") return RATES.steel_3x3_g_beam_ft;
  if (beamType === "3x8") return RATES.steel_3x8_14ga_ft;
  return 0;
}

// Beam's own end cap is sized to the beam type, not the wrap kit; I-beams don't
// take one. "3x8_no_insert" still gets the regular 3x8 end cap - it's the same
// physical beam, just shipped without the insert. "none" falls through the
// same way - no beam, no end cap.
export function beamEndcapRate(beamType: string): number {
  if (beamType === "double_3x8") return RATES.endcap_3x8;
  if (beamType === "3x3") return RATES.endcap_3x3;
  if (beamType === "3x8" || beamType === "3x8_no_insert") return RATES.endcap_3x8;
  return 0;
}

// Friendly display name — everywhere else the raw beamType string is shown as-is.
export function beamTypeLabel(beamType: string): string {
  if (beamType === "double_3x8") return "Double 3x8";
  if (beamType === "3x8_no_insert") return "3x8, No Insert";
  if (beamType === "none") return "No Beam";
  return beamType;
}

// 2 anchors per post — skipped entirely when the job is ground-mounted (posts set
// directly, no concrete/deck surface to anchor into).
export function anchorQty(totalPosts: number, groundAttachment: string): number {
  return groundAttachment === "ground_mount" ? 0 : totalPosts * 2;
}

// A deck-mounted job 12ft or higher needs extra labor/hardware to work at height -
// folded into the Misc $ field rather than its own line item.
export function deckHeightSurcharge(groundAttachment: string, deckHeight: number): number {
  return groundAttachment === "deck" && deckHeight >= 12 ? 250 : 0;
}

// Ground-mounted posts are set directly into a dug/poured hole rather than
// bolted onto a footing/deck surface, so the physical post material needs an
// extra 2ft of buried length beyond the visible/entered post height.
export function postMaterialLength(heightFt: number, groundAttachment: string): number {
  return groundAttachment === "ground_mount" ? heightFt + 2 : heightFt;
}

// $100 per hole for the concrete + labor to set each ground-mounted post.
// Not a purchasable material - excluded from the material list/order sheet on
// purpose - folded into the Misc $ bucket instead, same as deckHeightSurcharge.
export function groundMountSurcharge(groundAttachment: string, totalPosts: number): number {
  return groundAttachment === "ground_mount" ? totalPosts * 100 : 0;
}

// ── Wrap kit ──────────────────────────────────────────────────────────────
// A wrap kit dresses the raw structure in matching trim. Rates depend only on
// which material (3x8 or 2x6) was picked, not the product.
export interface WrapKitRates {
  is3x8: boolean;
  wrapRate: number;
  sideRate: number;
  endcapRate: number;
  insideBrktRate: number;
  outsideBrktRate: number;
  rafterRate: number;
}

export function wrapKitRates(wrapType: string): WrapKitRates {
  const is3x8 = wrapType === "3x8";
  return {
    is3x8,
    wrapRate:        is3x8 ? RATES.beam_3x8           : RATES.post_plate_2x6_ft,
    sideRate:        is3x8 ? RATES.sideplate_3x8_ft    : RATES.sideplate_2x6_ft,
    endcapRate:      is3x8 ? RATES.endcap_3x8          : RATES.endcap_2x6,
    insideBrktRate:  is3x8 ? RATES.inside_brkt_3x8     : RATES.inside_brkt_2x6,
    outsideBrktRate: is3x8 ? RATES.outside_brkt_3x8    : RATES.outside_brkt_2x6,
    rafterRate:      is3x8 ? RATES.rafter_tail_3x8_ft  : RATES.rafter_tail_2x6_ft,
  };
}

// Every wrap-kit finishing piece's rate is keyed off this same 2x6/3x8 choice,
// so the order sheet needs the dimension right on each line, not just implied
// by a wrap-type field elsewhere on the form.
function wrapDim(rates: WrapKitRates): string {
  return rates.is3x8 ? "3x8" : "2x6";
}

// Beam end cut (lib/pricing/types.ts EndCut) is only captured for Flat Panel
// (Newport) quotes today - other products simply won't pass an endCut, so
// these pieces come through unlabeled for them, same as before.
export const END_CUT_LABELS: Record<string, string> = {
  scallop: "Scallop", beveled: "Beveled", mitered: "Mitered", corbel: "Corbel",
};
function endCutSuffix(endCut?: string): string {
  return endCut && END_CUT_LABELS[endCut] ? ", " + END_CUT_LABELS[endCut] : "";
}

// Shade Beam: an extra freestanding support beam (Sampson post + 3x3 sleeve
// wrap + outside brackets), qty/length entered directly by the rep - not
// derived from the cover's own posts/beams. Shared across all 4 products so
// the 3-piece material breakdown stays identical everywhere it's offered.
export function shadeBeamItems(qty: number, length: number, color = ""): LineItem[] {
  if (qty <= 0 || length <= 0) return [];
  return [
    li("Shade Beam Post", qty, length, RATES.sampson_post_ft),
    li("Shade Beam Sleeve", qty, length, RATES.post_3x3_sleeve_ft, "", color),
    li("Shade Beam Brackets", qty * 2, 0, RATES.outside_brkt_3x8, "", color),
  ];
}

// Horizontal-2x6-board wall - fills the gap between the house wall and a
// post, or between two posts, on the side/front/back of the cover. Boards
// run the wall's own length (a rep-entered gap, not the run's own width/
// projection); the bracket here is a distinct full-length piece (2 per
// wall, running that same length), not the small per-rafter-tail
// outside_brkt_2x6 hardware used elsewhere. Board face height matches the
// stock name exactly (2x6 = 6in, 2x3 = 3in), not true dimensional sizing.
export const WALL_BOARD_6_FT = 0.5;
export const WALL_BOARD_3_FT = 0.25;

export interface WallBoard {
  type: "6" | "3";
  heightFt: number;
}

// Ordered top-to-bottom board pattern for one wall - the single source of
// truth for both pricing (wallItems below) and the diagram, so they can
// never disagree on how many boards or which alternate where. "Fence
// board" count: N boards + (N-1) gaps fill the wall's height; alternating
// repeats every (one 2x6 + one 2x3 + 2 gaps) instead of just (one 2x6 + 1 gap).
export function wallBoardPattern(wall: WallConfig): WallBoard[] {
  const gapFt = (wall.gapIn || 0) / 12;
  if (!wall.alternating2x3) {
    const unit = WALL_BOARD_6_FT + gapFt;
    const count = Math.max(1, Math.ceil((wall.height + gapFt) / unit));
    return Array.from({ length: count }, () => ({ type: "6" as const, heightFt: WALL_BOARD_6_FT }));
  }
  const unit = WALL_BOARD_6_FT + WALL_BOARD_3_FT + 2 * gapFt;
  const pairCount = Math.max(1, Math.ceil((wall.height + gapFt) / unit));
  const pattern: WallBoard[] = [];
  for (let i = 0; i < pairCount; i++) {
    pattern.push({ type: "6", heightFt: WALL_BOARD_6_FT });
    pattern.push({ type: "3", heightFt: WALL_BOARD_3_FT });
  }
  return pattern;
}

export function wallItems(walls: WallConfig[]): LineItem[] {
  const items: LineItem[] = [];
  (walls || []).forEach((wall, idx) => {
    if (wall.length <= 0 || wall.height <= 0) return;
    const num = idx + 1;
    const pattern = wallBoardPattern(wall);
    const count6 = pattern.filter((b) => b.type === "6").length;
    const count3 = pattern.filter((b) => b.type === "3").length;

    items.push(li("Wall #" + num + " - 2x6 Boards", count6, wall.length, RATES.rafter_2x6_032_ft, "ft", wall.color));
    if (wall.alternating2x3) {
      items.push(li("Wall #" + num + " - 2x3 Boards", count3, wall.length, RATES.lattice_2x3_ft, "ft", wall.color));
    }
    items.push(li("Wall #" + num + " - Outside Brackets", 2, wall.length, RATES.wall_outside_brkt_2x6_ft, "ft", wall.color));
  });
  return items;
}

// Post/beam finishing pieces every wrap-kit product gets: post plates, sideplates,
// post plate end caps, foam inserts, end caps, plugs. Independent of hanger/gutter type,
// so it applies the same whether the product has a generic gutter system (Flat
// Panel, W-Pan) or its own dedicated one (IRP/LRP).
export function wrapKitFinishingItems(rates: WrapKitRates, opts: {
  posts1: number; postHeight1: number;
  posts2: number; postHeight2: number;
  // Freestanding jobs only - a third post group (rear beam's own posts) that
  // needs its own Post Plates line (own height) but otherwise counts toward
  // the same totals (post plate End Caps, Foam Inserts) as posts1/posts2.
  postsRear?: number; postHeightRear?: number;
  projection1: number;
  width1: number;
  panelQty1: number;
  // Run 2's own panel count, folded into the Plugs quantity alongside
  // panelQty1 - a job with a second run needs plugs for those panels too.
  // Optional/defaults to 0 so existing single-run-aware callers are
  // unaffected.
  panelQty2?: number;
  colorPostsBeam: string;
  endCut?: string;
  // Freestanding only - the roof now overhangs the rear beam by the same
  // amount it already overhangs the front, so the sideplate has to span
  // 2ft further to actually reach both ends.
  isFreestanding?: boolean;
  // End Caps here are the rafter-tail position's own end caps (same
  // spacingQty formula as the tails/brackets in wrapKitRafterItems) for
  // Flat Panel/W-Pan - so those two callers gate this on their own Rafter
  // Tails toggle. IRP has no generic rafter/front-plate system at all (its
  // own dedicated LRP hardware is priced separately) and its End Caps here
  // are just a normal part of the Wrap Kit regardless of any rafter-tail
  // toggle - it always passes true.
  includeEndCaps: boolean;
}): LineItem[] {
  const items: LineItem[] = [];
  const postsRear = opts.postsRear ?? 0;
  const postHeightRear = opts.postHeightRear ?? 0;
  const totalPosts = opts.posts1 + opts.posts2 + postsRear;
  const dim = wrapDim(rates);

  // Post plates are square-cut (no end cut) and finished with a beveled end
  // cap on top, instead of the old mitered end cut + mitered cap.
  if (opts.posts1 > 0) {
    items.push(li("Post Plates #1 (" + dim + ")", opts.posts1 * 2, opts.postHeight1 + 1, rates.wrapRate, "", opts.colorPostsBeam));
  }
  if (opts.posts2 > 0) {
    items.push(li("Post Plates #2 (" + dim + ")", opts.posts2 * 2, opts.postHeight2 + 1, rates.wrapRate, "", opts.colorPostsBeam));
  }
  if (postsRear > 0) {
    items.push(li("Post Plates Rear (" + dim + ")", postsRear * 2, postHeightRear + 1, rates.wrapRate, "", opts.colorPostsBeam));
  }
  if (opts.projection1 > 0) {
    const sideplateLen = opts.projection1 + 2 + (opts.isFreestanding ? 2 : 0);
    items.push(li("Sideplates Cut One Side (" + dim + endCutSuffix(opts.endCut) + ")", 2, sideplateLen, rates.sideRate, "", opts.colorPostsBeam));
  }
  if (totalPosts > 0) {
    items.push(li("End Caps (" + dim + ", Beveled) - Post Plates", totalPosts * 2, 0, rates.endcapRate, "", opts.colorPostsBeam));
    items.push(li("Foam Inserts 2x6", totalPosts * 2, 0, RATES.foam_insert_2x6, "ea"));
  }
  if (opts.includeEndCaps && opts.width1 > 0) {
    const spacingQty = Math.round(opts.width1 / 2);
    items.push(li("End Caps (" + dim + ")", spacingQty + 2, 0, rates.endcapRate, "", opts.colorPostsBeam));
  }
  const totalPanelQty = opts.panelQty1 + (opts.panelQty2 ?? 0);
  if (totalPanelQty > 0) {
    items.push(li("Plugs", Math.round(totalPanelQty * 0.7) + 1, 0, RATES.plug_5_8));
  }

  return items;
}

// Rafter/hanger finishing pieces — only for products sharing the generic
// extruded-gutter/hanger system (Flat Panel, W-Pan). IRP/LRP has its own
// dedicated hanger/gutter/fascia parts and doesn't use these.
export function wrapKitRafterItems(rates: WrapKitRates, opts: {
  gutterType: string;
  width1: number;
  rafterTails: boolean;
  colorGutterFascia: string;
  colorPostsBeam: string;
  endCut?: string;
  // Freestanding only - a second call with variant "Rear" doubles this same
  // finishing set onto the rear beam, since it's now a real finished edge
  // (no house wall to tuck under) that looks the same as the front.
  variant?: string;
}): LineItem[] {
  const items: LineItem[] = [];
  const dim = wrapDim(rates);
  const suffix = opts.variant ? " " + opts.variant : "";

  if (opts.gutterType === "extruded" && opts.width1 > 0) {
    // A wrap-kit board like the side plates and rafter tails, so it's in the
    // Posts/Beam color - not the gutter's.
    items.push(li("Front Plate Gutter" + suffix + " (" + dim + ")", 1, opts.width1 + 1, rates.wrapRate, "", opts.colorPostsBeam));
  }
  // Rafter tails, and the brackets that mount them, only apply when the
  // tails are actually exposed - none of this is needed on a job with no
  // rafter tails at all.
  if (opts.width1 > 0 && opts.rafterTails) {
    const spacingQty = Math.round(opts.width1 / 2);
    items.push(li("Rafter Tails" + suffix + " (" + dim + endCutSuffix(opts.endCut) + ")", spacingQty, 0, rates.rafterRate, "", opts.colorPostsBeam));
    const bracketQty = spacingQty + 2;
    items.push(li("Inside Brackets" + suffix + " (" + dim + ")", bracketQty, 0, rates.insideBrktRate));
    items.push(li("Outside Brackets" + suffix + " (" + dim + ")", bracketQty, 0, rates.outsideBrktRate, "", opts.colorPostsBeam));
  }

  return items;
}
