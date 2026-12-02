import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

type Env = { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEYS: string; SUPABASE_SECRET_KEYS: string }
const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS" }
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers })

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers })
  const env: Env = { SUPABASE_URL: Deno.env.get("SUPABASE_URL")!, SUPABASE_PUBLISHABLE_KEYS: Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!, SUPABASE_SECRET_KEYS: Deno.env.get("SUPABASE_SECRET_KEYS")! }
  const token = request.headers.get("Authorization")?.replace("Bearer ", "")
  if (!token) return reply({ error: "Sign in is required" }, 401)
  const auth = createClient(env.SUPABASE_URL, JSON.parse(env.SUPABASE_PUBLISHABLE_KEYS).default, { global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data: { user }, error: authError } = await auth.auth.getUser()
  if (authError || !user) return reply({ error: "Invalid session" }, 401)
  const db = createClient(env.SUPABASE_URL, JSON.parse(env.SUPABASE_SECRET_KEYS).default)
  const path = new URL(request.url).pathname.split("/").filter(Boolean).slice(1)

  if (request.method === "GET" && path[0] === "threads") return listThreads(db, user.id)
  if (request.method === "POST" && path[0] === "threads" && path.length === 1) return createThread(request, db, user.id)
  if (request.method === "POST" && path[0] === "threads" && path[2] === "replies") return createReply(request, db, user.id, path[1])
  if (request.method === "DELETE" && path[0] === "threads" && path[1]) return remove(db, "support_threads", path[1], user.id)
  if (request.method === "DELETE" && path[0] === "replies" && path[1]) return remove(db, "support_replies", path[1], user.id)
  return reply({ error: "Not found" }, 404)
})

async function listThreads(db: ReturnType<typeof createClient>, userID: string) {
  const { data: threads, error } = await db.from("support_threads").select("id, title, body, author_id, posted_at").order("posted_at", { ascending: false })
  if (error) return reply({ error: error.message }, 500)
  const { data: replies } = await db.from("support_replies").select("id, thread_id, parent_id, body, author_id, posted_at").order("posted_at")
  return reply((threads ?? []).map(thread => ({ id: thread.id, title: thread.title, body: thread.body, postedAt: thread.posted_at, isOwner: thread.author_id === userID, replies: nest((replies ?? []).filter(item => item.thread_id === thread.id), thread.author_id, userID) })))
}

function nest(rows: any[], opID: string, userID: string, parentID: string | null = null): unknown[] {
  return rows.filter(row => row.parent_id === parentID).map(row => ({ id: row.id, threadID: row.thread_id, parentID: row.parent_id, body: row.body, postedAt: row.posted_at, isOwner: row.author_id === userID, isOP: row.author_id === opID, replies: nest(rows, opID, userID, row.id) }))
}

async function createThread(request: Request, db: ReturnType<typeof createClient>, userID: string) {
  const { title, body } = await request.json()
  if (typeof title !== "string" || !title.trim() || title.length > 50 || typeof body !== "string" || !body.trim() || body.length > 10000) return reply({ error: "Invalid thread" }, 400)
  const { error } = await db.from("support_threads").insert({ title: title.trim(), body: body.trim(), author_id: userID })
  return error ? reply({ error: error.message }, 500) : reply({ ok: true }, 201)
}

async function createReply(request: Request, db: ReturnType<typeof createClient>, userID: string, threadID: string) {
  const { body, parent_id } = await request.json()
  if (typeof body !== "string" || !body.trim() || body.length > 10000 || (parent_id !== undefined && typeof parent_id !== "string")) return reply({ error: "Invalid reply" }, 400)
  const { error } = await db.from("support_replies").insert({ thread_id: threadID, parent_id: parent_id ?? null, body: body.trim(), author_id: userID })
  return error ? reply({ error: error.message }, 500) : reply({ ok: true }, 201)
}

async function remove(db: ReturnType<typeof createClient>, table: "support_threads" | "support_replies", id: string, userID: string) {
  const { data, error } = await db.from(table).delete().eq("id", id).eq("author_id", userID).select("id")
  return error ? reply({ error: error.message }, 500) : data?.length ? reply({ ok: true }) : reply({ error: "Not found or not owned by this account" }, 404)
}
