import { inject } from "@vercel/analytics";
import type { CaptureResult, PostHog, PostHogConfig, Properties } from "posthog-js";

import type { Player } from "../core/board.ts";
import type { CardId, Rarity } from "../core/cards.ts";
import type { CharacterId } from "../core/characters.ts";
import type { WinReason } from "../core/game.ts";

/** How a game came about: on one screen, with a friend by code or link, or with a stranger. */
export type GameMode = "local" | "friend" | "matched" | "online";
/** How a guest reached a friend's table: typing the code, or opening the invite link. */
export type JoinVia = "code" | "invite_link";

/**
 * When and by whom a card was seen or taken. `game` counts from 1 within the match; `turn`
 * from 1 within the game, both players' turns alike; `side` tells two players on one
 * screen apart.
 */
export interface CardMoment {
  mode: GameMode;
  game: number;
  turn: number;
  side: Player;
}

/**
 * Every product event and what it carries. Never a room code or a chat line: only which
 * choices were made. Who made them is the visit's person, named by `identify`.
 */
export interface Events {
  menu_choice: { choice: "seek" | "join" | "host" | "local" | "rules" };
  /** A guest arrived by invite link; `invite_dead` follows if its game is gone or full. */
  invite_opened: Record<string, never>;
  invite_dead: { why: "missing" | "full" };
  room_created: { character: CharacterId };
  room_joined: { via: JoinVia; character: CharacterId };
  room_join_failed: { via: JoinVia; reason: "missing" | "full" | "unreachable" };
  search_started: { character: CharacterId };
  match_found: { waited_s: number };
  search_cancelled: { waited_s: number };
  game_started: { mode: GameMode };
  /** One per card shown at a pick: against `card_picked`, how often each card is taken. */
  card_offered: CardMoment & { card: CardId; rarity: Rarity };
  /**
   * `offered_rarities` lines up with `offered`. `rarest_offered` and `picked_rarest` are
   * `null` when the offer was not seen.
   */
  card_picked: CardMoment & {
    card: CardId;
    rarity: Rarity;
    offered: CardId[];
    offered_rarities: Rarity[];
    rarest_offered: Rarity | null;
    picked_rarest: boolean | null;
  };
  /** The Cut is a different choice from a normal pick. */
  pile_chosen: { mode: GameMode; pile: "single" | "pair" };
  card_played: { mode: GameMode; card: CardId };
  /** `outcome` is `local` on one screen, where both sides are the same people. */
  game_finished: {
    mode: GameMode;
    outcome: "won" | "lost" | "local";
    reason: WinReason;
    game: number;
  };
  rematch_started: { mode: GameMode };
  chat_sent: Record<string, never>;
}

/**
 * A room code is all it takes to join a game, so it never leaves the browser:
 * every invite path is reported as `/g/[code]`.
 */
export function redactRoomCode(url: string): string {
  const parsed = new URL(url);
  parsed.pathname = parsed.pathname.replace(/^\/g\/[^/]+/, "/g/[code]");
  return parsed.toString();
}

/** The same for any text that may hold an invite path: a URL, a path or a referrer. */
function redactRoomCodes(text: string): string {
  return text.replaceAll(/\/g\/[^/?#\s]+/g, "/g/[code]");
}

/** Redacts every string in a value, however deeply it sits in arrays and objects. */
function scrubValue(value: unknown): unknown {
  if (typeof value === "string") return redactRoomCodes(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value && typeof value === "object") return scrub(value);
  return value;
}

function scrub(properties: Properties): Properties {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [key, scrubValue(value)]),
  );
}

/** Strips room codes from every property PostHog would send, including URLs it adds itself. */
export function scrubEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  return {
    ...event,
    properties: scrub(event.properties),
    ...(event.$set && { $set: scrub(event.$set) }),
    ...(event.$set_once && { $set_once: scrub(event.$set_once) }),
  };
}

/**
 * Cookieless: nothing is stored in the browser, so each page load is a new person, named
 * only once they take a seat, and only the events in `Events` (plus page views) are sent. No replays,
 * autocapture, surveys or scripts fetched from PostHog later.
 */
export function posthogConfig(apiHost: string): Partial<PostHogConfig> {
  return {
    api_host: apiHost,
    persistence: "memory",
    person_profiles: "identified_only",
    capture_pageview: true,
    autocapture: false,
    rageclick: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    mask_personal_data_properties: true,
    before_send: scrubEvent,
  };
}

/** A call to make on PostHog, held while it loads. */
type Queued = (posthog: PostHog) => void;

/** Caps what is held while PostHog loads, should it never finish. */
const QUEUE_LIMIT = 100;

let client: PostHog | null = null;
/** Calls waiting for PostHog to load; `null` when nothing is to be sent at all. */
let queue: Queued[] | null = null;

/** This page load's person in PostHog: random and kept nowhere, so the next visit is new. */
const visitId = crypto.randomUUID();

interface AnalyticsEnv {
  PROD: boolean;
  VITE_POSTHOG_PROJECT_TOKEN?: string;
  VITE_POSTHOG_HOST?: string;
}

/**
 * Starts Vercel Web Analytics for visits, and PostHog for what players choose. Sends
 * nothing outside a production build. PostHog loads after the game, off its critical path;
 * events tracked meanwhile wait for it.
 */
export async function startAnalytics(env: AnalyticsEnv = import.meta.env): Promise<void> {
  inject({
    beforeSend: (event) => ({ ...event, url: redactRoomCode(event.url) }),
  });
  const token = env.VITE_POSTHOG_PROJECT_TOKEN;
  if (!env.PROD || !token) return;
  queue = [];
  try {
    const { default: posthog } = await import("posthog-js");
    posthog.init(token, posthogConfig(env.VITE_POSTHOG_HOST ?? "https://us.i.posthog.com"));
    client = posthog;
    for (const call of queue) call(posthog);
  } catch {
    // Blocked or offline: the game goes on without analytics.
  } finally {
    queue = null;
  }
}

/** Makes a call on PostHog now, or once it has loaded. Dropped outside production. */
function send(call: Queued): void {
  if (client) call(client);
  else if (queue && queue.length < QUEUE_LIMIT) queue.push(call);
}

/** Reports a product event. Does nothing until `startAnalytics` has been called in production. */
export function track<K extends keyof Events>(name: K, properties: Events[K]): void {
  send((posthog) => posthog.capture(name, properties));
}

/**
 * Names this visit's person after the player, so their events (those before too) show who
 * played. Called again under another name, the person takes the new one.
 */
export function identify(name: string): void {
  send((posthog) => posthog.identify(visitId, { name }));
}

/** Whole seconds since `start`, for how long a wait took. */
export function secondsSince(start: number, now = Date.now()): number {
  return Math.round((now - start) / 1000);
}
