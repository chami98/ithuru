/** A tiny stand-in for the Firebase Auth REST API, for browser tests only. Listens on loopback. */
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

const users = new Map();
const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function token(user) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: "https://securetoken.google.com/demo-ithuru", aud: "demo-ithuru",
    sub: user.localId, user_id: user.localId, email: user.email, name: user.displayName,
    auth_time: now, iat: now, exp: now + 3600, firebase: { sign_in_provider: "password" },
  };
  return `${part({ alg: "none", typ: "JWT" })}.${part(claims)}.`;
}
const session = (user) => ({
  idToken: token(user), refreshToken: user.localId, expiresIn: "3600",
  localId: user.localId, email: user.email, displayName: user.displayName,
});
const fromToken = (idToken) => users.get(JSON.parse(Buffer.from(idToken.split(".")[1], "base64url")).sub);
const byEmail = (email) => [...users.values()].find((u) => u.email === email);

function handle(path, body) {
  if (path.endsWith("accounts:signUp")) {
    if (byEmail(body.email)) return [400, { error: { code: 400, message: "EMAIL_EXISTS" } }];
    const user = { localId: randomUUID().replaceAll("-", ""), email: body.email, password: body.password, displayName: "" };
    users.set(user.localId, user);
    return [200, session(user)];
  }
  if (path.endsWith("accounts:signInWithPassword")) {
    const user = byEmail(body.email);
    if (!user || user.password !== body.password) return [400, { error: { code: 400, message: "INVALID_LOGIN_CREDENTIALS" } }];
    return [200, session(user)];
  }
  if (path.endsWith("accounts:sendOobCode")) return [200, { email: body.email }];
  if (path.endsWith("/token")) {
    const user = users.get(body.refresh_token);
    const id = token(user);
    return [200, { id_token: id, access_token: id, refresh_token: user.localId, expires_in: "3600", user_id: user.localId }];
  }
  const user = fromToken(body.idToken);
  if (!user) return [400, { error: { code: 400, message: "USER_NOT_FOUND" } }];
  if (path.endsWith("accounts:update")) {
    user.displayName = body.displayName ?? user.displayName;
    return [200, session(user)];
  }
  if (path.endsWith("accounts:delete")) {
    users.delete(user.localId);
    return [200, {}];
  }
  const info = { providerId: "password", email: user.email, federatedId: user.email, rawId: user.email };
  return [200, { users: [{ localId: user.localId, email: user.email, displayName: user.displayName, providerUserInfo: [info] }] }];
}

createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method !== "POST") return response.end("ok");
  let raw = "";
  request.on("data", (chunk) => (raw += chunk));
  request.on("end", () => {
    const body = raw.startsWith("{") ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
    const [status, result] = handle(new URL(request.url, "http://localhost").pathname, body);
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(result));
  });
}).listen(9099, "127.0.0.1");
