import type { RuleTester } from "oxlint/plugins-dev";

/**
 * Lint rules for hot files: the ones named `*.hot.ts`, whose code runs on every frame or
 * every step of an animation. The name is the promise; these rules hold a file to it.
 *
 * Code that runs sixty times a second must not make garbage: every object, array, closure
 * or string it makes has to be found and freed again, and that work comes as pauses in the
 * middle of an animation and as battery spent on nothing anyone sees. So inside a function
 * in a hot file nothing may be allocated. What a hot file needs, it makes once, at the top
 * level of the module, or is handed by whoever calls it.
 */

type Rule = Parameters<RuleTester["run"]>[1];
type Context = Parameters<NonNullable<Rule["create"]>>[0];

/** As much of a syntax node as these rules look at. */
interface Node {
  type: string;
  [key: string]: unknown;
}

const HOW = "Make it once at the top of the module, or have the caller pass it in, and reuse it.";

/** What may not appear inside a function of a hot file, and what to say about it. */
const MESSAGES = {
  object: `An object literal makes a new object every time this runs. ${HOW}`,
  array: `An array literal makes a new array every time this runs. ${HOW}`,
  construct: `\`new\` makes a new object every time this runs. ${HOW}`,
  closure:
    "A function written inside a function is made again every time the outer one runs. Move it to the top of the module and pass it what it needs.",
  spread: "Spreading and rest parameters build a new array or object every time this runs.",
  string:
    "Building a string makes a new one every time this runs. Pick from strings made once at the top of the module.",
  iterator:
    "This asks for an iterator, which is a new object every time. Count through it with an index instead.",
  pattern:
    "Taking an array apart by pattern goes through an iterator, which is a new object every time. Read the items by index.",
  suspend: "A function that can be suspended keeps its state in a new object on every call.",
  regex: `A regular expression literal makes a new object every time this runs. ${HOW}`,
  call: "`{{name}}` returns something new every time it is called. Write into something kept from before.",
} as const;
type MessageId = keyof typeof MESSAGES;

/** Methods that hand back a new array, object, function or string. */
const MAKERS = new Set([
  "map",
  "filter",
  "slice",
  "concat",
  "flat",
  "flatMap",
  "toSorted",
  "toReversed",
  "toSpliced",
  "splice",
  "split",
  "join",
  "keys",
  "values",
  "entries",
  "clone",
  "toArray",
  "bind",
  "toString",
  "toFixed",
  "padStart",
  "padEnd",
  "repeat",
  "replace",
  "replaceAll",
]);
/** The same for functions reached through a name, such as `Object.keys`. */
const MAKER_OBJECTS = new Set(["Object", "Array", "JSON"]);
const MAKER_FUNCTIONS = new Set(["String", "structuredClone", "Symbol"]);

const FUNCTIONS = ["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"];

function nameOf(node: unknown): string | null {
  const named = node as Node | null;
  return named?.type === "Identifier" ? String(named.name) : null;
}

function isText(node: unknown): boolean {
  const literal = node as Node;
  return (
    literal.type === "TemplateLiteral" ||
    (literal.type === "Literal" && typeof literal.value === "string")
  );
}

const noAllocation: Rule = {
  meta: {
    type: "problem",
    docs: { description: "Nothing may be allocated inside a function of a hot file." },
    messages: MESSAGES,
    schema: [],
  },
  create(context: Context) {
    /** How many functions deep the visit is. At the top level, anything may be made. */
    let depth = 0;
    /** Inside a `throw`, the frame is lost anyway: an error may be made there. */
    let throwing = 0;
    const flag = (node: unknown, messageId: MessageId, data?: Record<string, string>) => {
      if (depth === 0 || throwing > 0) return;
      context.report({ node: node as never, messageId, ...(data ? { data } : {}) });
    };
    const enter = (node: unknown) => {
      const fn = node as Node;
      // A class's methods are made once with the class, not each time something runs.
      const method = (fn.parent as Node | undefined)?.type === "MethodDefinition";
      if (!method) flag(node, "closure");
      depth++;
      if (fn.async === true || fn.generator === true) flag(node, "suspend");
    };
    const leave = () => {
      depth--;
    };
    const visitors: Record<string, (node: unknown) => void> = {
      ThrowStatement: () => {
        throwing++;
      },
      "ThrowStatement:exit": () => {
        throwing--;
      },
      ObjectExpression: (node) => flag(node, "object"),
      ArrayExpression: (node) => flag(node, "array"),
      NewExpression: (node) => flag(node, "construct"),
      ClassExpression: (node) => flag(node, "closure"),
      ClassDeclaration: (node) => flag(node, "closure"),
      SpreadElement: (node) => flag(node, "spread"),
      RestElement: (node) => flag(node, "spread"),
      ForOfStatement: (node) => flag(node, "iterator"),
      ForInStatement: (node) => flag(node, "iterator"),
      ArrayPattern: (node) => flag(node, "pattern"),
      AwaitExpression: (node) => flag(node, "suspend"),
      YieldExpression: (node) => flag(node, "suspend"),
      TaggedTemplateExpression: (node) => flag(node, "string"),
      TemplateLiteral(node) {
        if (((node as Node).expressions as unknown[]).length > 0) flag(node, "string");
      },
      Literal(node) {
        if ((node as Node).regex) flag(node, "regex");
      },
      BinaryExpression(node) {
        const { operator, left, right } = node as Node;
        if (operator === "+" && (isText(left) || isText(right))) flag(node, "string");
      },
      CallExpression(node) {
        const callee = (node as Node).callee as Node;
        const called = nameOf(callee);
        if (called && MAKER_FUNCTIONS.has(called)) flag(node, "call", { name: called });
        if (callee.type !== "MemberExpression") return;
        const method = nameOf(callee.property);
        if (!method) return;
        const owner = nameOf(callee.object);
        if (owner && MAKER_OBJECTS.has(owner)) flag(node, "call", { name: `${owner}.${method}` });
        else if (MAKERS.has(method)) flag(node, "call", { name: method });
      },
    };
    for (const type of FUNCTIONS) {
      visitors[type] = enter;
      visitors[`${type}:exit`] = leave;
    }
    return visitors;
  },
};

const onlyHotImports: Rule = {
  meta: {
    type: "problem",
    docs: { description: "A hot file may only run code from other hot files." },
    messages: {
      cold: "`{{source}}` is not a hot file, so nothing stops it from allocating. A hot file may import values only from other `.hot.ts` files and from packages named in this rule's `allow`; types may come from anywhere.",
    },
    schema: [
      {
        type: "object",
        properties: { allow: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
  },
  create(context: Context) {
    const [options] = context.options as Array<{ allow?: string[] } | undefined>;
    const allowed = new Set(options?.allow);
    return {
      ImportDeclaration(node: unknown) {
        const { source, importKind, specifiers } = node as Node;
        const from = String((source as Node).value);
        if (importKind === "type" || from.endsWith(".hot.ts") || allowed.has(from)) return;
        const imported = specifiers as Node[];
        // `import { type A, type B }` brings in nothing that runs.
        if (imported.length > 0 && imported.every((one) => one.importKind === "type")) return;
        context.report({ node: node as never, messageId: "cold", data: { source: from } });
      },
    };
  },
};

export default {
  meta: { name: "hot" },
  rules: { "no-allocation": noAllocation, "only-hot-imports": onlyHotImports },
};
