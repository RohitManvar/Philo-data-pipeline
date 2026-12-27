import type { NextApiRequest, NextApiResponse } from "next";
import { forward, requireEmail } from "../../../lib/savedServer";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH" && req.method !== "DELETE") {
    return res.status(405).json({ detail: "Method Not Allowed" });
  }
  const email = await requireEmail(req, res);
  if (!email) return;

  const path = `/${encodeURIComponent(email)}/${encodeURIComponent(req.query.slug as string)}`;
  if (req.method === "DELETE") return forward(res, path, "DELETE");
  return forward(res, `${path}/note`, "PATCH", { note: req.body?.note });
}
