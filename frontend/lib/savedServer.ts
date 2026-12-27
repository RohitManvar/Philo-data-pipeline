import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../pages/api/auth/[...nextauth]";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** The signed-in reader's email, from the session only. Never trust one sent by the browser. */
export async function requireEmail(req: NextApiRequest, res: NextApiResponse): Promise<string | null> {
  const session = await getServerSession(req, res, authOptions);
  const email = session?.user?.email;
  if (!email) res.status(401).json({ detail: "Sign in to use your reading list" });
  return email ?? null;
}

/** Forward a reading-list request to the API, proving it comes from this server. */
export async function forward(res: NextApiResponse, path: string, method = "GET", body?: unknown) {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) {
    console.error("INTERNAL_API_SECRET is not set; reading lists are unavailable");
    return res.status(503).json({ detail: "Reading lists are not configured" });
  }
  try {
    const r = await fetch(`${API}/saved${path}`, {
      method,
      headers: { "Content-Type": "application/json", "X-Internal-Secret": secret },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.status(r.status).json(await r.json());
  } catch {
    return res.status(502).json({ detail: "Could not reach the API" });
  }
}
