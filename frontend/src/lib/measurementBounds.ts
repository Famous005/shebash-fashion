export interface MeasurementField {
  key: string;
  label: string;
  instruction: string;
  min: number;
  max: number;
}

export const MEASUREMENT_FIELDS: MeasurementField[] = [
  { key: "bust",           label: "Bust Circumference",      instruction: "Fullest part of the bust, tape parallel to the floor.", min: 26, max: 60 },
  { key: "underbust",      label: "Underbust Circumference", instruction: "Snugly directly beneath the bust line.",               min: 22, max: 54 },
  { key: "waist",          label: "Natural Waist",           instruction: "Narrowest part of the torso above the navel.",         min: 20, max: 56 },
  { key: "hip",            label: "Hip Circumference",       instruction: "Fullest part of hips and buttocks (approx. 8–9\" below waist).", min: 28, max: 68 },
  { key: "shoulder_width", label: "Shoulder Width",          instruction: "Outer edge of left shoulder bone to right, across the back.", min: 12, max: 22 },
  { key: "half_length",    label: "Half-Length",             instruction: "Shoulder top over bust point down to natural waist.",  min: 13, max: 21 },
  { key: "blouse_length",  label: "Blouse / Top Length",     instruction: "Shoulder top down to desired blouse hem.",             min: 16, max: 32 },
  { key: "sleeve_length",  label: "Sleeve Length",           instruction: "Shoulder tip to desired length.",                      min: 4,  max: 28 },
  { key: "armhole",        label: "Armhole / Bicep",         instruction: "Fullest part of the upper arm.",                       min: 9,  max: 24 },
  { key: "skirt_length",   label: "Skirt / Wrapper Length",  instruction: "Natural waist down to knee, midi, or floor length.",   min: 18, max: 48 },
  { key: "gown_length",    label: "Full Gown Length",        instruction: "Shoulder top over bust straight down to desired hem.", min: 34, max: 68 },
];