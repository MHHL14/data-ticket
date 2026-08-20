# Deploying this, and what the access screen is not

For whoever needs this next. You were probably not in any of the conversations
that built it, so this assumes nothing.

## What this is

A static React application. There is no backend, no database, no model call and
no network request of any kind after the page loads. Every figure on every
screen is computed in the browser from a hand-written model and a deterministic
generator — the same seed produces the same fifty-four months every time.

Nothing a visitor does leaves their machine. What they decide, request or adjust
is held in their own browser's local storage and nowhere else, which is also why
*Reset* genuinely resets: there is no other copy.

## Deploying it

One command, from the repository root, on an account that owns the project:

```
npx vercel deploy --prod
```

`vercel.json` sets the build command to
`npm run check:confidentiality && npm run build`, so the confidentiality check
runs first and a failure stops the deploy before anything is built. That
ordering is the point of the file; do not reduce it to `npm run build`.

First time on a new account, `npx vercel` (without `--prod`) will link the
directory and create the project, then deploy a preview. Everything is in the
repository — there are no environment variables and no secrets to configure.

### Before you deploy

Run the same four checks locally. They take about a minute together.

```
npx tsc --noEmit
npx vitest run
npm run check:confidentiality
npm run build
```

## The password is a doorknob, not a lock

The access screen asks for `abn`. **That password is in the JavaScript bundle.**
Anybody who opens the source, or the network tab, or simply views the deployed
file, walks straight past it. It is not encryption, it is not authentication,
and it will not survive anybody who is actually curious.

It is there for a smaller and real job: a link gets forwarded, and the person
who opens it should not land cold on a table of numbers nobody has told them are
invented. The gate states that the environment is synthetic before the first
screen is drawn.

**This is acceptable here for exactly two reasons, and only while both hold:**

1. Every figure behind the door is invented. There is no real portfolio, no real
   counterparty, and no instance-level data of any kind — the environment models
   attributes, terms, rules and controls, never records.
2. The build blocks on system identifiers, so nothing behind the door names a
   real system.

If either stops being true, the doorknob stops being enough, and no amount of
password-strengthening fixes it — the password is in the bundle either way.

**Real protection is Vercel's own deployment protection**, which runs in front
of the page and decides whether the bundle is served at all. Turn it on where
the account allows it: Vercel dashboard → the project → Settings → Deployment
Protection → *Vercel Authentication* (or a Shareable Link for people outside the
team). On a Hobby account, protection for production deployments may not be
available; if it is not, the doorknob is the whole of it, and the two conditions
above are the entire basis for that being all right.

## If the link needs revoking

In order of speed.

1. **Fastest, no login needed by the reader:** Vercel dashboard → the project →
   Deployments → the deployment in question → ⋯ → **Delete**. The URL stops
   serving immediately.
2. **Keeps the project, closes the door:** Settings → Deployment Protection →
   set it to *Standard Protection*. Anyone without account access gets an
   authentication wall instead of the app.
3. **Everything, permanently:** Settings → **Delete Project**.

Changing the password in `src/gate/PasswordGate.tsx` and redeploying is **not**
revocation. The old deployment keeps serving at its own URL until it is deleted,
and the new password is in the new bundle in plain text anyway.

There is nothing to purge beyond the deployment itself: no database, no logs
containing anything a visitor typed, and no copy of anybody's session anywhere
but in their own browser.

## Redeploying after a change

Same one command. `npx vercel deploy --prod` rebuilds from the current working
directory, confidentiality check first.

If it fails, read the first lines of the build log: a confidentiality violation
prints the file, the line number and the offending text, and the build stops
there rather than shipping.

## The confidentiality check, and what it actually reads

`npm run check:confidentiality` refuses three things anywhere in the repository:
internal system identifiers of the `AAB.SYS.nnnn` form, email addresses, and raw
IPv4 addresses.

It reads **everything that ships**: `src`, `scripts`, `public`, `index.html` and
`vercel.json`. That list is asserted in `scripts/check-confidentiality.test.ts`
rather than left to inspection — it previously read only `src` and `scripts`,
and an identifier planted in `index.html` passed the check and reached a green
build. If you add a new directory whose contents are served, add it to
`filesToCheck` and to that test.

It does **not** read `dist`, which is generated from files it has already read
and is rebuilt on the deploying machine.

## Two things that are deliberate, so nobody "fixes" them

**The six delivering entities carry the bank's own subsidiary names.** Their
figures do not: every coverage number attached to them is an assumption, is
labelled as one on *Where these numbers come from*, and can be set to something
else by any visitor who disagrees. If naming them is ever a problem, the names
live in one array in `src/model/entities.ts`.

**The four initiative owners are named colleagues.** That is intentional — the
initiatives view exists to show who owns what — and naming a colleague is
allowed where naming a system is not. They are in `src/model/initiatives.ts`.

## Screen size

Designed for a laptop 1280 wide and up. Below that it degrades rather than
breaks. A phone is not a target device, and that is a choice rather than an
omission.
