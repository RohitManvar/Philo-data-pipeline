import type { NextApiRequest, NextApiResponse } from "next";
import { forward, requireEmail } from "../../../lib/savedServer";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ detail: "Method Not Allowed" });
  }
  const email = await requireEmail(req, res);
  if (!email) return;

  if (req.method === "GET") return forward(res, `/${encodeURIComponent(email)}`);

  const { slug, philosopher_name, era, school } = req.body || {};
  return forward(res, "", "POST", { user_email: email, slug, philosopher_name, era, school });
}
