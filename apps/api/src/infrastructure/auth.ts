import { createHash, randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import {
  deleteCookie,
  getCookie,
  getSignedCookie,
  setCookie,
  setSignedCookie,
} from "hono/cookie";
import * as oidc from "openid-client";
import { db } from "@aiquis/kit/runtime";
import { provision } from "./projects.js";

export const origin = new URL(process.env.APP_ORIGIN || "http://127.0.0.1:5173")
  .origin;
const local = (url: URL) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
const production = process.env.NODE_ENV === "production";
if ((production || !local(new URL(origin))) && !origin.startsWith("https://"))
  throw new Error("APP_ORIGIN にはHTTPSが必要です");
export const demo =
  !production &&
  local(new URL(origin)) &&
  process.env.AIQUIS_LOCAL_DEMO === "1";
const secret = process.env.SESSION_SECRET;
const secure = origin.startsWith("https://");
const cookie = { httpOnly: true, secure, sameSite: "Lax" as const, path: "/" };
const callback = origin + "/api/auth/callback";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
let client: oidc.Configuration | undefined;
async function config() {
  if (client) return client;
  const issuer = new URL(process.env.OIDC_ISSUER!);
  if (
    !secret ||
    secret.length < 32 ||
    !process.env.OIDC_CLIENT_ID ||
    !process.env.OIDC_CLIENT_SECRET
  )
    throw new Error("OIDC settings missing");
  const execute = [oidc.enableNonRepudiationChecks];
  if (local(issuer) && !production) execute.push(oidc.allowInsecureRequests);
  client = await oidc.discovery(
    issuer,
    process.env.OIDC_CLIENT_ID,
    process.env.OIDC_CLIENT_SECRET,
    oidc.ClientSecretBasic(),
    { execute },
  );
  return client;
}
async function session(c: Context, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      hash: hash(token),
      userId,
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  setCookie(c, "aiquis_session", token, { ...cookie, maxAge: 3600 });
}
export async function currentUser(c: Context) {
  const token = getCookie(c, "aiquis_session");
  if (!token) return null;
  const row = await db.session.findUnique({ where: { hash: hash(token) } });
  return row && row.expiresAt > new Date() ? row.userId : null;
}
export const auth = new Hono();
auth.get("/login", async (c) => {
  const conf = await config();
  const verifier = oidc.randomPKCECodeVerifier(),
    state = oidc.randomState(),
    nonce = oidc.randomNonce();
  await setSignedCookie(
    c,
    "aiquis_flow",
    JSON.stringify({ verifier, state, nonce, expires: Date.now() + 600_000 }),
    secret!,
    { ...cookie, maxAge: 600 },
  );
  const url = oidc.buildAuthorizationUrl(conf, {
    redirect_uri: callback,
    scope: "openid",
    response_type: "code",
    state,
    nonce,
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
  });
  return c.redirect(url.href);
});
auth.get("/callback", async (c) => {
  const conf = await config();
  const flow = await getSignedCookie(c, secret!, "aiquis_flow");
  deleteCookie(c, "aiquis_flow", cookie);
  if (!flow) return c.text("ログインをやり直してください", 400);
  const { verifier, state, nonce, expires } = JSON.parse(flow);
  if (expires < Date.now())
    return c.text("ログインの有効期限が切れました", 400);
  const url = new URL(callback);
  url.search = new URL(c.req.url).search;
  const tokens = await oidc.authorizationCodeGrant(conf, url, {
    pkceCodeVerifier: verifier,
    expectedState: state,
    expectedNonce: nonce,
    idTokenExpected: true,
  });
  const claims = tokens.claims()!;
  const user = await provision(claims.iss, claims.sub);
  await session(c, user.id);
  return c.redirect("/");
});
auth.post("/demo", async (c) => {
  if (!demo) return c.notFound();
  const user = await provision("urn:aiquis:local-demo", "developer", true);
  await session(c, user.id);
  return c.json({ ok: true });
});
auth.post("/logout", async (c) => {
  const token = getCookie(c, "aiquis_session");
  if (token) await db.session.deleteMany({ where: { hash: hash(token) } });
  deleteCookie(c, "aiquis_session", cookie);
  return c.json({ ok: true });
});

// The service credential is shared across requests, never the user's session.
export async function issueGatewayToken() {
  return oidc.clientCredentialsGrant(await config(), { scope: "ai.invoke" });
}
