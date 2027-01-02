import type { ContestKind } from "@/data/social";
import type { IconName } from "./appearance";

export const CONTEST_KINDS: ContestKind[] = ["most", "least", "sober", "drinking"];

export const CONTEST_ICONS: Record<ContestKind, IconName> = { most: "glass-mug-variant", least: "feather", sober: "water", drinking: "fire" };
