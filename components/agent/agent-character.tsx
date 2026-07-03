"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import styles from "./kyro.module.css";

export type CharacterState = "idle" | "thinking" | "working" | "success";

/**
 * Kyro — a little Kyron-gold blob with eyes. Pure SVG + CSS keyframes, no
 * animation deps. State drives the mood: idle bobs and blinks, thinking
 * squints with orbiting dots, working pulses, success flashes happy eyes.
 */
export function AgentCharacter({
  state,
  className,
}: {
  state: CharacterState;
  className?: string;
}) {
  const gradientId = useId();
  return (
    <div className={cn(styles.character, className)} data-state={state}>
      <div className={styles.orbit} aria-hidden>
        <span className={styles.dot} />
        <span className={styles.dot} />
        <span className={styles.dot} />
      </div>
      <svg viewBox="0 0 64 64" className={styles.body} role="img" aria-label="Kyro">
        <defs>
          <radialGradient id={gradientId} cx="38%" cy="28%" r="80%">
            <stop offset="0%" stopColor="#FFEE8F" />
            <stop offset="55%" stopColor="#FCD700" />
            <stop offset="100%" stopColor="#D6B500" />
          </radialGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="26"
          fill={`url(#${gradientId})`}
          stroke="#1E1C1A"
          strokeOpacity="0.85"
          strokeWidth="2.5"
        />
        <ellipse cx="23" cy="19" rx="7" ry="4.5" fill="#FFF7C2" opacity="0.7" />
        <g className={styles.eyes}>
          <ellipse className={styles.eye} cx="24" cy="31" rx="3.4" ry="4.8" fill="#1E1C1A" />
          <ellipse className={styles.eye} cx="40" cy="31" rx="3.4" ry="4.8" fill="#1E1C1A" />
        </g>
        <g className={styles.happyEyes} aria-hidden>
          <path
            d="M20 31 q4 -5.5 8 0"
            stroke="#1E1C1A"
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M36 31 q4 -5.5 8 0"
            stroke="#1E1C1A"
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
          />
        </g>
        <path
          d="M26 41.5 q6 4.5 12 0"
          stroke="#1E1C1A"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
    </div>
  );
}
