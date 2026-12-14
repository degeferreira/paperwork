// Run with Node + tsx and the checked-out SilverBullet 2.11.1 source as argv[2].
// This is a runtime unit test, not browser automation.
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const upstream = process.argv[2];
assert(upstream, "Pass the absolute path of the SilverBullet 2.11.1 checkout");
const source = (name: string) => import(pathToFileURL(`${upstream}/client/space_lua/${name}.ts`).href);
const { parseBlock, parseExpressionString } = await source("parse");
const { evalStatement, evalExpression } = await source("eval");
const { luaBuildStandardEnv } = await source("stdlib");
const { LuaEnv, LuaStackFrame, LuaTable, LuaNativeJSFunction, luaValueToJS } = await source("runtime");
class Element {
  children: unknown[] = [];
  isConnected = true;
  value = "";
  textContent = "";
  focused = false;
  selectionStart = 0;
  selectionEnd = 0;
  events: Record<string, Function> = {};
  attrs: Record<string, string> = {};
  dataset: Record<string,string> = {};
  constructor(public tag: string) {}
  appendChild(child: unknown) { this.children.push(child); }
  replaceChildren() { this.children = []; }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  addEventListener(key: string, value: Function) { this.events[key] = value; }
  focus() { this.focused = true; }
  setSelectionRange(start: number, end: number) { this.selectionStart = start; this.selectionEnd = end; }
  async click() { await this.events.click?.(); }
}
(globalThis as any).document = {
  createElement: (tag: string) => new Element(tag), createTextNode: (text: string) => text, hidden: false,
};
// Avoid starting real timers during this isolated widget test.
globalThis.setInterval = (() => 1) as any;
const timers = new Map<number, Function>();
let timerId = 0;
globalThis.setTimeout = ((callback: Function) => { timers.set(++timerId, callback); return timerId; }) as any;
globalThis.clearTimeout = ((id: number) => timers.delete(id)) as any;
async function flushTimers() { const pending = [...timers.values()]; timers.clear(); for (const callback of pending) await callback(); }
const env = luaBuildStandardEnv();
const fn = (callback: (...args: any[]) => any) => new LuaNativeJSFunction({ callback });
const registered: any[] = [];
const localStore = new Map<string, any>();
env.set("clientStore", new LuaTable({get: fn((key: string) => localStore.get(key)),
  set: fn((key: string, value: any) => {localStore.set(key, value);}), delete: fn((key: string) => {localStore.delete(key);})}));
env.set("space", new LuaTable({pageExists: fn(() => true)}));
let lastRequest: any;
let remoteMismatch = false;
let panel: Element;
let panelMode = "";
let panelsClosed = 0;
let note = "# Minha nota\nTexto manual.\n";
let searchCalls = 0;
let selectedAction = "cite";
let navigated = "";
env.set("editor", new LuaTable({
  showPanel: fn((_slot: string, mode: string, html: Element) => { panel = html; panelMode = mode; }),
  hidePanel: fn(() => { panelsClosed++; }), filterBox: fn(() => ({ value: selectedAction })),
  navigate: fn((page: string) => { navigated = page; }),
  getCurrentPage: fn(() => "Minha nota"), getText: fn(() => note),
  insertAtCursor: fn((text: string) => { note = text + note; }),
  setText: fn((text: string) => { note = text; }), save: fn(() => {}),
  flashNotification: fn((error: string, kind: string) => { if (kind === "error") throw new Error(error); }),
}));
const citationHelpers = await import(new URL("../Library/Scripts/Citations.js", import.meta.url).href);
const documentHelpers = await import(new URL("../Library/Scripts/Documents.js", import.meta.url).href);
const micropostHelpers = {};
env.get("js").set("importFromSpace", fn((path: string) => path.endsWith("Documents.js") ? documentHelpers : (path.endsWith("Microposts.js") || path.endsWith("Panels.js")) ? micropostHelpers : citationHelpers));
env.set("config", new LuaTable({ get: fn(() => "https://legacy.example.test"), set: fn((...args) => registered.push(args)) }));
env.set("jsonschema", new LuaTable({ validateObject: fn(() => undefined) }));
env.set("net", new LuaTable({ proxyFetch: fn((url: string, options: any) => {
  lastRequest = {url, options};
  if (url.includes("/.fs/")) return {status: 200, body: remoteMismatch ? "Versão antiga" : note};
  if (url.endsWith("/paperwork/documents/fixture/original")) return {status:200,body:new Uint8Array([37,80,68,70,45])};
  if (url.endsWith("/paperwork/documents/fixture/propose") || url.endsWith("/paperwork/documents/fixture/proposal")) return {status: 200, body: {run_id:"fixture-run",blocks: [{id: "b1", parent_id: null, context: "Daily/2026-10-31", text: "Texto fiel", kind: "bullet", page: 1}], review: [], pages: ["// 2026-10-31\n• Texto fiel"]}};
  if (url.endsWith("/paperwork/settings")) return {status:200, body:{silverbullet_url:"http://sb",vikunja_url:"http://vk",provider:"manual",model:"",local_url:"http://localhost:11434/v1",external_allowed:false}};
  if (url.endsWith("/pressroom/settings")) return {status:200, body:{repository:"git@github.com:test/site.git",public_url:"https://example.org",enabled:false,blog_enabled:false}};
  if (url.endsWith("/settings")) return {status:200, body:{timezone:"UTC",vikunja_url:"http://vk",vikunja_public_url:"http://vk",inbox_id:1,saved_filter_id:1,readeck_url:"http://readeck",daily_enabled:false,zotero_enabled:false,readeck_enabled:false}};
  if (url.endsWith("/paperwork/documents")) return {status: 200, body: []};
  if (url.endsWith("/daily/reconcile")) return {status: 200, body: {processed: 0}};
  if (url.endsWith("/blog/posts")) return {status: 200, body: [{phase: "local", title: "Rascunho", date: "2026-10-03", path: "Website/Blog/pt/rascunho.md", draft: true}]};
  if (url.endsWith("/blog/preview")) return {status: 200, body: {text: "+++\ndraft = true\n+++\nPrévia", warnings: [], images: 0, draft: true}};
  if (url.endsWith("/blog/sync")) return {status: 200, body: {path: "Minha nota", message: "Sincronizado"}};
  if (url.endsWith("/invalid")) return {status: 200, headers: {"x-proxy-status-code": "422"}, body: {detail: "Invalid identity"}};
  if (url.endsWith("/daily/open")) return {status: 200, body: {path: "Daily/2026-10-03"}};
  if (url.endsWith("/microposts/publish")) return {status: 200, body: {phase: "published"}};
  if (url.includes("/search?")) { searchCalls++; return { status: 200, body: [{key: "ABCD1234", id: "bookmark123", url: "https://example.org", title: "Título parcial", authors: ["Silva"], year: 2020}] }; }
  if (url.endsWith("/import")) return { status: 200, body: {path: "Reading/Bookmark"} };
  if (url.endsWith("/cite")) return { status: 200, body: {citation: "(Silva, 2020)", reference: "Silva, A. (2020). *Livro*.", identity: "user:7809704:ABCD1234", path: "Literature/Silva 2020"} };
  return {
  status: 200,
  body: url.endsWith("status") ? { jobs: { daily: { error: null } }, git: { error: "GitHub not configured" }, uncertain_tasks: 0 } : {
    title: "TODAS TAREFAS", updated: "2026-10-02T00:00:00Z",
    tasks: [{ id: 7, title: "Runtime fixture", done: false }],
  },
}; }) }));

const base = fileURLToPath(new URL("../", import.meta.url));
for (const name of [upstream+"/libraries/Library/Std/APIs/Command.md", upstream+"/libraries/Library/Std/APIs/Widget.md", upstream+"/libraries/Library/Std/APIs/DOM.md", upstream+"/libraries/Library/Std/APIs/Syntax.md", base+"Library/Paperwork.md", base+"Library/Daily and Zotero.md"]) {
 for (const match of readFileSync(name,"utf8").matchAll(/```space-lua\n([\s\S]*?)\n```/g)) {
  const ast = parseBlock(match[1], {ref:name}); const tl=new LuaEnv(); tl.setLocal("_GLOBAL",env);
  await evalStatement(ast,new LuaEnv(env),new LuaStackFrame(tl,ast.ctx));
 }
}
const run = (code:string) => evalExpression(parseExpressionString(code),env,LuaStackFrame.createWithGlobalEnv(env));
assert.equal(await run(`paperwork.taskSyncLabel('{"id":160,"origin":"fixture"}')`), "Tarefa sincronizada com Vikunja");
assert.equal(await run(`paperwork.taskSyncLabel('{"origin":"fixture"}')`), "Tarefa aguardando sincronização com Vikunja");
assert.equal(await run(`paperwork.taskSyncLabel('broken')`), "Metadados de sincronização inválidos");
assert.equal(await run(`paperwork.taskSyncLabel('{"id":0}')`), "Tarefa aguardando sincronização com Vikunja");
assert.equal(await run(`paperwork.taskSyncLabel('null')`), "Metadados de sincronização inválidos");
// Use the installed extension's registered patterns, rather than duplicating them.
const syntaxRegistration = registered.map(args => args.map(arg => luaValueToJS(arg))).find(args => args[0]?.[0] === "syntaxExtensions");
assert(syntaxRegistration, "Task syntax must be registered");
const syntaxSpec = syntaxRegistration[1];
const badge = await syntaxSpec.renderWidget('{"id":160,"origin":"fixture"}');
assert.equal(badge._isWidget, true);
assert(badge.html.children.includes("Tarefa sincronizada com Vikunja"));
assert(!JSON.stringify(badge.html).includes("fixture"), "Badge must not expose synchronization JSON");
const { buildExtendedMarkdownLanguage } = await import(pathToFileURL(`${upstream}/client/markdown_parser/parser.ts`).href);
const language = buildExtendedMarkdownLanguage({PaperworkTaskSync: syntaxSpec});
for (const state of [" ", "x"]) {
  const text = `- [${state}] Minha tarefa <!-- sb-task:{"id":160,"origin":"fixture"} -->`;
  const tree = language.parser.parse(text);
  assert(tree.toString().includes("PaperworkTaskSync("), "Task marker must render as custom syntax, not an HTML comment");
  assert.equal(tree.length, text.length, "Source text must remain intact");
}
assert(!language.parser.parse("Texto <!-- outro comentário -->").toString().includes("PaperworkTaskSync"));
assert(!language.parser.parse('`<!-- sb-task:{"id":160} -->`').toString().includes("PaperworkTaskSync"));
localStore.set("personal-hub.desktop.v1",{server:"https://desktop.example.test",token:"synthetic"});
console.log("Desktop detected:", await run("paperwork.desktopConnection() ~= nil"));
await run("paperwork.daily()");
console.log("Daily navigated:",navigated,"request:",lastRequest?.url);
assert.equal(await run("paperwork.desktopConnection() ~= nil"),true,"Daily must recognize the connection saved by Relay");
assert.equal(lastRequest,undefined,"Desktop Daily must open locally without server access");
let created="";
env.set("space",new LuaTable({pageExists:fn(()=>false),readPage:fn(()=>{throw new Error("Not found")}),writePage:fn((_page:string,text:string)=>{created=text})}));
await run("paperwork.daily()");
assert(created.includes("## Diário"));
created="";
env.set("space",new LuaTable({pageExists:fn(()=>false),readPage:fn(()=>{throw new Error("Read unavailable")}),writePage:fn(()=>{created="unsafe"})}));
await evalStatement(parseBlock('local ok = pcall(paperwork.daily); assert(not ok)'),env,LuaStackFrame.createWithGlobalEnv(env));
assert.equal(created,"");
await run("paperwork.syncDaily()");
assert(lastRequest.url.endsWith("/daily/reconcile"));
remoteMismatch=true;
await evalStatement(parseBlock('local ok = pcall(paperwork.syncDaily); assert(not ok)'),env,LuaStackFrame.createWithGlobalEnv(env));
assert(lastRequest.url.includes("/.fs/"));
localStore.clear();
lastRequest=undefined;
env.set("net",new LuaTable({proxyFetch:fn(()=>{throw new Error("Offline")})}));
env.set("space",new LuaTable({pageExists:fn(()=>true)}));
await run("paperwork.daily()");
assert.match(navigated,/^Daily\/\d{4}-\d{2}-\d{2}$/);
assert.equal(lastRequest,undefined);
env.set("space",new LuaTable({pageExists:fn(()=>false),readPage:fn(()=>{throw new Error("Not found")}),writePage:fn((_page:string,text:string)=>{created=text})}));
await run("paperwork.daily()");
assert(created.includes("## Diário"));
console.log("PASS: Desktop existing/missing Daily; no unsafe overwrite on read failure; sync mismatch guard; unconfigured Desktop with failing proxy.");
