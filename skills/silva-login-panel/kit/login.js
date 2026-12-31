// Email and password logins by invite link, on Supabase. Works with 1-login.sql. No email service.
import { createClient } from "./supabase.js";
export const ok = ({ data, error }) => { if (error) throw new Error(why(error.message)); return data; };
// Supabase hides the reason when the invite is refused, so it is put back here.
const why = (m = "") => (/saving new user|invite_needed/i.test(m) ? "invite_needed" : /already registered|already been registered/i.test(m) ? "email_taken" : /invalid login/i.test(m) ? "wrong_login" : /weak|at least/i.test(m) ? "weak_password" : m || "offline");
export function login(url, key) {
  const db = createClient(url, key, { auth: { detectSessionInUrl: false } });
  const enter = async (email, password) => ok(await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
  return {
    db, enter,
    async who() { const { session } = ok(await db.auth.getSession()); if (!session) return null; const m = ok(await db.from("members").select("access, name, team_id").eq("user_id", session.user.id).maybeSingle()); return m ? { ...m, user: session.user.id } : { access: "none", name: session.user.email }; },
    leave: () => db.auth.signOut({ scope: "local" }),
    invite: async (token) => ok(await db.rpc("invite_info", { token })),
    async accept(token, { email, password, again }) {
      if (again) return enter(ok(await db.rpc("new_password", { token, password })), password);
      const r = ok(await db.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { invite: token } } })); if (!r.session) throw new Error("email_confirm_is_on");
    },
  };
}
