"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [checkingSession, setCheckingSession] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function checkSession() {
      const supabase = createClient();

      const { data } = await supabase.auth.getSession();

      if (data.session?.user) {
        router.replace("/panel");
        return;
      }

      setCheckingSession(false);
    }

    checkSession();
  }, [router]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoggingIn(true);
    setErrorMessage("");

    const supabase = createClient();

    const cleanEmail = email.trim().toLowerCase();

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      setErrorMessage(error.message || "Giriş yapılamadı.");
      setLoggingIn(false);
      return;
    }

    router.replace("/panel");
  }

  if (checkingSession) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="rounded-3xl border border-white/10 bg-zinc-950 p-8 text-center">
          <p className="text-zinc-400">Oturum kontrol ediliyor...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-yellow-500/30 bg-yellow-500/10">
            <span className="font-black text-yellow-400">TT</span>
          </div>

          <h1 className="mt-5 text-3xl font-black">
            Tattoo Ticket Solo
          </h1>

          <p className="mt-2 text-sm text-zinc-400">
            Tek kullanıcı stüdyo yönetim paneli.
          </p>
        </div>

        {errorMessage && (
          <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-sm text-red-200">{errorMessage}</p>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm text-zinc-400">
              E-posta
            </label>

            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrorMessage("");
              }}
              required
              className="w-full rounded-2xl border border-white/10 bg-black px-4 py-4 text-white outline-none focus:border-yellow-500/60"
              placeholder="ornek@mail.com"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-zinc-400">
              Şifre
            </label>

            <input
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrorMessage("");
              }}
              required
              className="w-full rounded-2xl border border-white/10 bg-black px-4 py-4 text-white outline-none focus:border-yellow-500/60"
              placeholder="Şifreni gir"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full rounded-2xl bg-yellow-500 px-5 py-4 font-black text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loggingIn ? "Giriş yapılıyor..." : "Panele Giriş Yap"}
          </button>
        </form>
      </section>
    </main>
  );
}