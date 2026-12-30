import { memo, useEffect, useId, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from "react-native-svg";
import type { Garnish } from "@/constants/drinks";
import { GLASSES, isGlass, type Glass } from "@/constants/glasses";
import { photoSource } from "@/data/photos";
import type { Level } from "@/data/types";
import { useTheme } from "@/theme/ThemeProvider";

// How a drink looks, whichever way its icon was made.
export type DrinkLook =
  | { kind: "glass"; glass: string; color: string; garnish?: Garnish }
  | { kind: "emoji"; emoji: string }
  | { kind: "photo"; photoId: string }
  | { kind: "mix" };

const WIDTH = 48;
const HEIGHT = 56;
const FILL: Record<Level, number> = { 1: 0.3, 2: 0.65, 3: 1 };

const Lime = ({ x, y, r = 6, rind = "#4FA82E", flesh = "#C9EE8A" }: { x: number; y: number; r?: number; rind?: string; flesh?: string }) => (
  <>
    <Circle cx={x} cy={y} r={r} fill={flesh} stroke={rind} strokeWidth={1.8} />
    <Path d={`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}`} stroke={rind} strokeWidth={0.9} />
  </>
);

const Ice = ({ y }: { y: number }) => (
  <>
    <Rect x={15} y={y} width={9} height={9} rx={1.5} fill="#FFFFFF" opacity={0.55} transform={`rotate(-14 19 ${y + 4})`} />
    <Rect x={24} y={y + 5} width={9} height={9} rx={1.5} fill="#FFFFFF" opacity={0.4} transform={`rotate(18 28 ${y + 9})`} />
  </>
);

// Under the outline and cut to the glass: foam and ice, at the liquid's surface.
const inside = (garnish: Garnish | undefined, surface: number): ReactNode => {
  switch (garnish) {
    case "bubbles":
      return [
        [21.5, 5],
        [26, 9],
        [22.5, 14],
        [25.5, 19],
      ].map(([x, down]) => <Circle key={down} cx={x} cy={surface + down} r={1.3} fill="#FFFBEA" />);
    case "foam":
    case "darkFoam":
      return <Rect x={0} y={surface - 1} width={WIDTH} height={5} fill={garnish === "foam" ? "#FFF6DC" : "#F0C48A"} />;
    case "ice":
    case "iceLime":
      return <Ice y={surface - 3} />;
    case "apple":
      return [[20, 8], [27, 14], [22, 20], [28, 26]].map(([x, dy]) => <Circle key={dy} cx={x} cy={surface + dy} r={1.3} fill="#FFFFFF" opacity={0.7} />);
    case "beans":
      return [18, 24, 30].map((x) => <Circle key={x} cx={x} cy={surface + 3} r={2.4} fill="#4A2A18" />);
    default:
      return null;
  }
};

const LETTER_R = "M20 34.4V22.6H24.2A3.6 3.6 0 0 1 24.2 29.8H20M24.1 29.8L28 34.4";

// On top of everything: what sits on the rim, or is printed on the can.
const onTop = (garnish: Garnish | undefined, stroke: string, liquidId: string): ReactNode => {
  switch (garnish) {
    case "lemonStraw":
      return (
        <>
          <Path d="M25 30L35 4H42" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <Lime x={9} y={11} r={7} rind="#E8B70C" flesh="#FFF07A" />
        </>
      );
    case "lime":
      return <Lime x={34} y={19} />;
    case "iceLime":
      return <Lime x={35} y={9} />;
    case "apple":
      return (
        <>
          <Path d="M36 3C31 0 28 5 30 10C31 13 34 14 36 12.5C38 14 41 13 42 10C44 5 41 0 36 3Z" fill="#DD4B39" />
          <Path d="M36 3C36 1 37.5 0 39 0.4" stroke="#4FA82E" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        </>
      );
    case "cherry":
      return (
        <>
          <Path d="M32 11C33 6 36 3 40 2" stroke="#4FA82E" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Circle cx={32} cy={12} r={4} fill="#E0314B" />
        </>
      );
    case "berries":
      return (
        <>
          <Lime x={36} y={6} r={5.5} />
          <Circle cx={19} cy={25} r={2.2} fill="#4B4FA3" />
          <Circle cx={25} cy={27} r={2.2} fill="#4B4FA3" />
        </>
      );
    case "sugar":
      return (
        <>
          <Line x1={6} y1={8} x2={43} y2={8} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Rect x={20} y={1} width={8} height={6} rx={1} fill="#FFFFFF" stroke={stroke} strokeWidth={1} />
        </>
      );
    case "letterR":
      // In the middle of the can: white on the drink, in the outline's colour above it.
      return (
        <>
          <Path d={LETTER_R} fill="none" stroke={stroke} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
          <G clipPath={`url(#${liquidId})`}>
            <Path d={LETTER_R} fill="none" stroke="#FFFFFF" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        </>
      );
    case "beans":
      return <Path d="M24 2C28 7 30 10 28 14C27 17 21 17 20 14C18.5 11 22 8 24 2Z" fill="#5AA9F5" opacity={0.9} />;
    default:
      return null;
  }
};

function GlassDrawing({ glass, color, garnish, level, clipId, stroke }: { glass: Glass; color: string; garnish?: Garnish; level: Level; clipId: string; stroke: string }) {
  const surface = glass.bottom - (glass.bottom - glass.top) * FILL[level];
  return (
    <>
      <Defs>
        <ClipPath id={clipId}>
          <Path d={glass.bowl} />
        </ClipPath>
        <ClipPath id={`${clipId}-l`}>
          <Rect x={0} y={surface} width={WIDTH} height={glass.bottom - surface} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect x={0} y={surface} width={WIDTH} height={glass.bottom - surface} fill={color} />
        {inside(garnish, surface)}
      </G>
      {glass.details && <Path d={glass.details} fill="none" stroke={stroke} strokeWidth={1.2} opacity={0.6} strokeLinecap="round" />}
      <Path d={glass.stem ? `${glass.bowl}${glass.stem}` : glass.bowl} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {onTop(garnish, stroke, `${clipId}-l`)}
    </>
  );
}

// Three glasses side by side: a day with different drinks.
function MixDrawing({ level, clipId, stroke }: { level: Level; clipId: string; stroke: string }) {
  return (
    <>
      <G transform="translate(-1 25) scale(0.54)">
        <GlassDrawing glass={GLASSES.martini} color="#1FD6A8" level={level} clipId={`${clipId}-a`} stroke={stroke} />
      </G>
      <G transform="translate(5 14) scale(0.74)">
        <GlassDrawing glass={GLASSES.wine} color="#A3123A" level={level} clipId={`${clipId}-b`} stroke={stroke} />
      </G>
      <G transform="translate(15.5 7) scale(0.84)">
        <GlassDrawing glass={GLASSES.pint} color="#FFC53D" garnish="foam" level={level} clipId={`${clipId}-c`} stroke={stroke} />
      </G>
    </>
  );
}

// An emoji or a picture has no liquid to pour: the whole is faint and its lower part, up to the level, is solid.
function Filled({ level, width, height, children }: { level: Level; width: number; height: number; children: ReactNode }) {
  const solid = height * FILL[level];
  return (
    <View style={{ width, height }}>
      {level < 3 && <View style={{ position: "absolute", width, height, opacity: 0.3 }}>{children}</View>}
      <View style={{ position: "absolute", bottom: 0, width, height: solid, overflow: "hidden" }}>
        <View style={{ position: "absolute", bottom: 0, width, height }}>{children}</View>
      </View>
    </View>
  );
}

function PhotoImage({ id, size }: { id: string; size: number }) {
  const { colors } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    photoSource(id)
      .then((next) => !cancelled && setUri(next))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);
  const style = { width: size, height: size, borderRadius: size * 0.24, backgroundColor: colors.tonal };
  // The key keeps the picture in the cache although its signed address changes every hour.
  return uri ? <Image source={{ uri, cacheKey: id }} style={style} contentFit="cover" /> : <View style={style} />;
}

// size: the icon's height; its width follows (48 : 56).
export const DrinkIcon = memo(function DrinkIcon({ look, level = 3, size = 56 }: { look: DrinkLook; level?: Level; size?: number }) {
  const { colors } = useTheme();
  // The id ends up in url(#...), where React's own characters around it aren't allowed. Whatever is added to it goes
  // after a dash: React counts in letters too, so "1" + "l" would be the id of another icon, and take its shape.
  const clipId = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const width = (size * WIDTH) / HEIGHT;

  if (look.kind === "emoji") {
    return (
      <Filled level={level} width={width} height={size}>
        <Text allowFontScaling={false} style={{ width, height: size, lineHeight: size, fontSize: width * 0.78, textAlign: "center" }}>
          {look.emoji}
        </Text>
      </Filled>
    );
  }
  if (look.kind === "photo") {
    return (
      <View style={{ height: size, justifyContent: "center" }}>
        <Filled level={level} width={width} height={width}>
          <PhotoImage id={look.photoId} size={width} />
        </Filled>
      </View>
    );
  }
  return (
    <Svg width={width} height={size} viewBox={`0 -1 ${WIDTH} ${HEIGHT}`}>
      {look.kind === "mix" ? (
        <MixDrawing level={level} clipId={clipId} stroke={colors.glass} />
      ) : (
        <GlassDrawing
          glass={GLASSES[isGlass(look.glass) ? look.glass : "pint"]}
          color={look.color}
          garnish={look.garnish}
          level={level}
          clipId={clipId}
          stroke={colors.glass}
        />
      )}
    </Svg>
  );
});

// A day without alcohol.
export const EmptyGlass = memo(function EmptyGlass({ size = 56 }: { size?: number }) {
  const { colors } = useTheme();
  const { bowl, stem } = GLASSES.wine;
  return (
    <Svg width={(size * WIDTH) / HEIGHT} height={size} viewBox={`0 -1 ${WIDTH} ${HEIGHT}`}>
      <Path d={`${bowl}${stem}`} fill="none" stroke={colors.glassEmpty} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});
