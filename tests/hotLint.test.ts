import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";

import plugin from "../lint/hot.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });
const { "no-allocation": noAllocation, "only-hot-imports": onlyHotImports } = plugin.rules;

const inTick = (body: string) => `export function tick(items: number[], out: Vec3) { ${body} }`;

tester.run("hot/no-allocation", noAllocation, {
  valid: [
    // Whatever is needed is made once, as the module loads.
    "const scratch = { x: 0 }; const pool: Thing[] = []; for (let i = 0; i < 8; i++) pool.push(new Thing());",
    "const NAMES: string[] = []; for (let hue = 0; hue < 8; hue++) NAMES.push(`hue ${hue}`);",
    inTick("for (let i = 0; i < items.length; i++) out.x += items[i] ?? 0;"),
    inTick("const { x, y } = out; out.z = x + y;"),
    inTick("out.set(1, 2, 3).multiplyScalar(2);"),
    inTick("context.fillStyle = COLOURS[i] ?? 'black';"),
    // An error ends the frame anyway.
    inTick("if (!out) throw new Error(`no out for ${items.length}`);"),
    "class Pool { take() { return this.free; } }",
  ],
  invalid: [
    { code: inTick("const at = { x: 1 };"), errors: [{ messageId: "object" }] },
    { code: inTick("const at = [1, 2];"), errors: [{ messageId: "array" }] },
    { code: inTick("const at = new Vector3();"), errors: [{ messageId: "construct" }] },
    { code: inTick("items.forEach((item) => use(item));"), errors: [{ messageId: "closure" }] },
    { code: inTick("function inner() {} inner();"), errors: [{ messageId: "closure" }] },
    {
      code: inTick("use(...items);"),
      errors: [{ messageId: "spread" }],
    },
    {
      code: "export function tick(...items: number[]) {}",
      errors: [{ messageId: "spread" }],
    },
    { code: inTick("context.fillStyle = `hsl(${out.x})`;"), errors: [{ messageId: "string" }] },
    { code: inTick("label.text = 'x: ' + out.x;"), errors: [{ messageId: "string" }] },
    { code: inTick("for (const item of items) use(item);"), errors: [{ messageId: "iterator" }] },
    { code: inTick("for (const key in out) use(key);"), errors: [{ messageId: "iterator" }] },
    { code: inTick("const [first] = items;"), errors: [{ messageId: "pattern" }] },
    { code: "export async function tick() {}", errors: [{ messageId: "suspend" }] },
    { code: inTick("return /a+/.test(name);"), errors: [{ messageId: "regex" }] },
    {
      code: inTick("return items.slice(1);"),
      errors: [{ messageId: "call", data: { name: "slice" } }],
    },
    {
      code: inTick("return out.clone();"),
      errors: [{ messageId: "call", data: { name: "clone" } }],
    },
    {
      code: inTick("return Object.keys(out);"),
      errors: [{ messageId: "call", data: { name: "Object.keys" } }],
    },
    {
      code: inTick("return String(out.x);"),
      errors: [{ messageId: "call", data: { name: "String" } }],
    },
    // A callback is a function like any other: nothing says it runs only as the module loads.
    {
      code: "const pool = Array.from({ length: 8 }, () => new Thing());",
      errors: [{ messageId: "construct" }],
    },
    // A method is as hot as the function it stands in for.
    {
      code: "class Loop { tick() { return { x: 1 }; } }",
      errors: [{ messageId: "object" }],
    },
  ],
});

tester.run("hot/only-hot-imports", onlyHotImports, {
  valid: [
    'import { redraw } from "./frame.hot.ts";',
    'import type { Vec3 } from "./layout.ts";',
    'import { type Vec3, type Place } from "./layout.ts";',
    { code: 'import { MathUtils, type Object3D } from "three";', options: [{ allow: ["three"] }] },
  ],
  invalid: [
    {
      code: 'import { slotPosition } from "./layout.ts";',
      errors: [{ messageId: "cold", data: { source: "./layout.ts" } }],
    },
    {
      code: 'import { slotPosition, type Vec3 } from "./layout.ts";',
      errors: [{ messageId: "cold" }],
    },
    {
      code: 'import { gsap } from "gsap";',
      options: [{ allow: ["three"] }],
      errors: [{ messageId: "cold" }],
    },
    { code: 'import * as THREE from "three";', errors: [{ messageId: "cold" }] },
  ],
});
