export interface Env { DB: D1Database }

type ThreadRow = { id: string; title: string; body: string; owner_uuid: string; posted_at: string }
type ReplyRow = { id: string; thread_id: string; parent_id: string | null; body: string; owner_uuid: string; posted_at: string }

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors } })
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-Device-UUID", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS" }
const owner = (request: Request) => request.headers.get("X-Device-UUID") ?? ""
const validOwner = (value: unknown): value is string => typeof value === "string" && /^[A-Z1-9]{8}$/.test(value)
const id = () => crypto.randomUUID()

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors })
    const url = new URL(request.url)
    const path = url.pathname.split("/").filter(Boolean)
    const device = owner(request)

    try {
      if (request.method === "GET" && path.join("/") === "threads") return listThreads(env, device)
      if (request.method === "POST" && path.join("/") === "threads") return createThread(request, env)
      if (request.method === "POST" && path.length === 3 && path[0] === "threads" && path[2] === "replies") return createReply(request, env, path[1])
      if (request.method === "DELETE" && path.length === 2 && path[0] === "threads") return remove(env, "threads", path[1], device)
      if (request.method === "DELETE" && path.length === 2 && path[0] === "replies") return remove(env, "replies", path[1], device)
      return json({ error: "Not found" }, 404)
    } catch (error) {
      console.error(error)
      return json({ error: "Unable to process the request" }, 500)
    }
  }
}

async function listThreads(env: Env, device: string) {
  const { results = [] } = await env.DB.prepare("SELECT id, title, body, owner_uuid, posted_at FROM threads ORDER BY posted_at DESC").all<ThreadRow>()
  const { results: replyRows = [] } = await env.DB.prepare("SELECT id, thread_id, parent_id, body, owner_uuid, posted_at FROM replies ORDER BY posted_at ASC").all<ReplyRow>()
  const repliesByThread = new Map<string, ReplyRow[]>()
  replyRows.forEach(reply => repliesByThread.set(reply.thread_id, [...(repliesByThread.get(reply.thread_id) ?? []), reply]))
  return json(results.map(thread => ({ id: thread.id, title: thread.title, body: thread.body, postedAt: thread.posted_at, isOwner: thread.owner_uuid === device, replies: nestReplies(repliesByThread.get(thread.id) ?? [], thread.owner_uuid, device) })))
}

function nestReplies(rows: ReplyRow[], opUUID: string, device: string) {
  const byParent = new Map<string | null, ReplyRow[]>()
  rows.forEach(row => byParent.set(row.parent_id, [...(byParent.get(row.parent_id) ?? []), row]))
  const map = (parentID: string | null): unknown[] => (byParent.get(parentID) ?? []).map(row => ({ id: row.id, threadID: row.thread_id, parentID: row.parent_id, body: row.body, postedAt: row.posted_at, isOwner: row.owner_uuid === device, isOP: row.owner_uuid === opUUID, replies: map(row.id) }))
  return map(null)
}

async function createThread(request: Request, env: Env) {
  const body = await request.json<{ title?: unknown; body?: unknown; owner_uuid?: unknown }>()
  if (!validOwner(body.owner_uuid) || typeof body.title !== "string" || !body.title.trim() || body.title.length > 50 || typeof body.body !== "string" || !body.body.trim() || body.body.length > 10000) return json({ error: "Invalid thread" }, 400)
  const now = new Date().toISOString()
  await env.DB.prepare("INSERT INTO threads (id, title, body, owner_uuid, posted_at) VALUES (?, ?, ?, ?, ?)").bind(id(), body.title.trim(), body.body.trim(), body.owner_uuid, now).run()
  return json({ ok: true }, 201)
}

async function createReply(request: Request, env: Env, threadID: string) {
  const body = await request.json<{ body?: unknown; owner_uuid?: unknown; parent_id?: unknown }>()
  if (!validOwner(body.owner_uuid) || typeof body.body !== "string" || !body.body.trim() || body.body.length > 10000 || (body.parent_id !== undefined && typeof body.parent_id !== "string")) return json({ error: "Invalid reply" }, 400)
  const thread = await env.DB.prepare("SELECT id FROM threads WHERE id = ?").bind(threadID).first()
  if (!thread) return json({ error: "Thread not found" }, 404)
  if (body.parent_id) { const parent = await env.DB.prepare("SELECT id FROM replies WHERE id = ? AND thread_id = ?").bind(body.parent_id, threadID).first(); if (!parent) return json({ error: "Reply parent not found" }, 400) }
  await env.DB.prepare("INSERT INTO replies (id, thread_id, parent_id, body, owner_uuid, posted_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id(), threadID, body.parent_id ?? null, body.body.trim(), body.owner_uuid, new Date().toISOString()).run()
  return json({ ok: true }, 201)
}

async function remove(env: Env, table: "threads" | "replies", recordID: string, device: string) {
  if (!validOwner(device)) return json({ error: "Unauthorized" }, 401)
  const result = await env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND owner_uuid = ?`).bind(recordID, device).run()
  return result.meta.changes ? json({ ok: true }) : json({ error: "Not found or not owned by this device" }, 404)
}
