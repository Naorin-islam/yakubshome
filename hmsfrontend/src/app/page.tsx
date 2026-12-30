"use client";

import Image from "next/image";
import Link from "next/link";
import { Manrope } from "next/font/google";
import AvailableRooms from "@/components/AvailableRooms";
import CountUp from "@/components/CountUp";
import { homeFor } from "@/components/DashboardLayout";
import Reveal from "@/components/Reveal";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { formatCurrency } from "@/lib/format";
import { roomService, settingsService } from "@/services";
import daySign from "../../public/yakubs-home-day.jpg";
import nightSign from "../../public/yakubs-home-night.jpg";

const manrope = Manrope({ subsets: ["latin"] });

const NAV = [
  ["#rooms", "Rooms"],
  ["#living", "Living here"],
  ["#apply", "Apply"],
  ["#questions", "Questions"],
  ["#contact", "Contact"],
];

const HEADLINE = "Find a room that feels like home.".split(" ");

const SERVICES = [
  ["Bills you can check", "Rent and electricity are listed separately, with both meter readings."],
  ["Pay your way", "Cash, bKash, Nagad, Rocket or bank. Every confirmed payment has a receipt."],
  ["Repairs without phone calls", "Report a problem online and follow it until it is fixed."],
  ["Private complaints", "Only you, the owner and the admin can read them."],
];

const EXAMPLE_BILL = [
  ["Rent", "Monthly", 8000],
  ["Electricity", "120 units at ৳9", 1080],
] as const;

const STEPS = [
  ["Choose a room", "Compare photos, videos and rent. No account needed."],
  ["Create an account", "Use your name, email and mobile number."],
  ["Send your application", "Add your NID, occupation and move-in date."],
  ["Get the answer", "The owner's decision appears in your account."],
];

const QUESTIONS = [
  ["Do I need an account to see the rooms?", "No. Every available room is open to everyone on this page."],
  ["What do I need to apply?", "An account, your NID number, your occupation, the number of people who will stay and your move-in date."],
  ["How do I pay the rent?", "Pay by bKash, Nagad, Rocket or bank and submit the transaction ID in your account, or pay the owner in cash."],
  ["Can I cancel my application?", "Yes, while it is still waiting for an answer."],
];

// left %, top %, delay s, duration s. Shown at night only, around the flower bed.
const FIREFLIES = [
  [38, 72, 0, 9], [46, 84, 2.5, 11], [53, 66, 5, 10], [60, 88, 1, 12], [67, 78, 3.5, 9],
  [74, 90, 6, 11], [81, 70, 1.8, 10], [88, 83, 4.4, 12], [94, 62, 0.7, 11],
];

/** Moves the warm light in the hero to the mouse. */
function followPointer(e: React.PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--light-x", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--light-y", `${e.clientY - box.top}px`);
}

const heading = "text-balance text-3xl font-extrabold tracking-tight text-gray-900 md:text-5xl";
const pill = "inline-flex items-center justify-center whitespace-nowrap rounded-full font-bold transition duration-300";
const primary = `${pill} bg-gray-900 text-white hover:-translate-y-0.5 hover:shadow-lg dark:text-[#14110f]`;
const onDark = `${pill} bg-amber-300 text-black hover:-translate-y-0.5 hover:bg-amber-200`;

/** The gate sign, in the picture that matches the theme. Decorative without a name. */
function SignPhoto({ name }: { name?: string }) {
  // Lazy loading fetches only the picture the current theme shows.
  const look = `${name ? "sign-light " : ""}h-full w-full object-cover object-[53%_50%]`;
  return (
    <>
      <Image src={daySign} alt={name ? `The name sign at the gate of ${name} by day` : ""} placeholder="blur" sizes="(min-width: 1024px) 100vw, 160vw" className={`${look} dark:hidden`} />
      <Image src={nightSign} alt={name ? `The lit name sign at the gate of ${name} at night` : ""} placeholder="blur" sizes="(min-width: 1024px) 100vw, 160vw" className={`${look} hidden dark:block`} />
    </>
  );
}

export default function HomePage() {
  const { user, propertyName } = useAuth();
  const rooms = useApi(() => roomService.available());
  const { data: property } = useApi(() => settingsService.property());

  const open = rooms.data ?? [];
  const lowestRent = open.length ? Math.min(...open.map((r) => r.rent)) : null;
  const billTotal = EXAMPLE_BILL.reduce((sum, [, , amount]) => sum + amount, 0);

  return (
    <div className={`${manrope.className} overflow-x-clip bg-[#fafaf8] dark:bg-(--background)`}>
      <div aria-hidden className="scroll-progress fixed inset-x-0 top-0 z-40 h-1 origin-left bg-amber-400" />
      <header className="sticky top-3 z-30 px-3 md:top-4 lg:px-[calc(4vw-1.75rem)]">
        <div className="flex h-16 items-center gap-3 rounded-full border border-gray-200 bg-(--surface)/85 pl-5 pr-3 shadow-sm backdrop-blur-md sm:gap-5 sm:pl-7">
          <Link href="/" className="mr-auto whitespace-nowrap text-lg font-extrabold tracking-tight text-gray-900">
            {propertyName}
          </Link>
          <nav aria-label="Page sections" className="hidden items-center gap-7 text-sm font-semibold text-gray-600 lg:flex">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="nav-link py-1 transition-colors hover:text-gray-900">{label}</a>
            ))}
          </nav>
          <ThemeToggle />
          <Link href={user ? homeFor(user.role) : "/login"} className={`${primary} h-10 px-5 text-sm`}>
            {user ? "Dashboard" : "Login"}
          </Link>
        </div>
      </header>

      <main>
        {/* The photo runs behind the header, so the hero starts at the top edge. */}
        <section onPointerMove={followPointer} className="hero relative isolate -mt-16 flex overflow-clip bg-[#14110f] text-white lg:h-[min(100svh,54vw)] lg:min-h-[640px] lg:items-center">
          <div aria-hidden className="absolute inset-0 -z-10 scale-110 opacity-50 blur-2xl">
            <SignPhoto />
          </div>
          <div className="hero-photo absolute inset-x-0 top-12 -z-10 h-[90vw] sm:h-[62vw] lg:inset-y-0 lg:left-[20%] lg:right-[-16%] lg:h-auto">
            <div className="sign-drift h-full">
              <SignPhoto name={propertyName} />
            </div>
          </div>
          <div aria-hidden className="hero-shade absolute inset-0 -z-10" />
          <div aria-hidden className="hero-light pointer-events-none absolute inset-0 -z-10" />
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden lg:dark:block">
            {FIREFLIES.map(([left, top, delay, duration]) => (
              <span
                key={left}
                className="firefly absolute h-1.5 w-1.5 rounded-full bg-amber-200"
                style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
              />
            ))}
          </div>

          <div className="w-full px-5 pb-14 pt-[calc(90vw+2.5rem)] sm:pt-[calc(62vw+2.5rem)] md:px-10 lg:px-[4vw] lg:pb-8 lg:pt-24">
            <h1 className="text-[2.75rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:max-w-[38vw] lg:text-[clamp(2.75rem,4.4vw,5.5rem)]">
              {HEADLINE.map((word, i) => (
                <span key={i}>
                  <span className="word-mask">
                    <span className="word" style={{ animationDelay: `${i * 70}ms` }}>{word}</span>
                  </span>{" "}
                </span>
              ))}
            </h1>
            <p className="rise mt-5 max-w-md text-lg leading-relaxed text-white/85 lg:max-w-[30vw]" style={{ animationDelay: "550ms" }}>
              See photos, videos and rent for every open room. Apply online when one suits you.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3 lg:max-w-[38vw]" style={{ animationDelay: "680ms" }}>
              <a href="#rooms" className={`${onDark} h-14 px-8`}>See available rooms</a>
              {!user && (
                <Link href="/register" className={`${pill} h-14 border border-white/50 px-7 text-white hover:-translate-y-0.5 hover:border-white hover:bg-white/10`}>
                  Create account
                </Link>
              )}
            </div>
            {/* Keeps its height while the rooms load, so nothing jumps. */}
            <div className="mt-10 min-h-14">
              {lowestRent !== null && (
                <dl className="rise flex gap-10">
                  <div>
                    <dt className="text-sm text-white/75">Open now</dt>
                    <dd className="text-2xl font-extrabold"><CountUp value={open.length} /> {open.length === 1 ? "room" : "rooms"}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-white/75">Rent from</dt>
                    <dd className="text-2xl font-extrabold"><CountUp value={lowestRent} currency /></dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </section>

        <AvailableRooms rooms={rooms.data} loading={rooms.loading} error={rooms.error} />

        <section id="living" className="scroll-mt-20 border-y border-gray-200 bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-24">
            <div>
              <Reveal><h2 className={heading}>Everything about your room, in one account.</h2></Reveal>
              <div className="mt-10">
                {SERVICES.map(([title, text], i) => (
                  <Reveal key={title} delay={i * 80} className="border-t border-gray-200 py-5">
                    <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                    <p className="mt-1 leading-relaxed text-gray-600">{text}</p>
                  </Reveal>
                ))}
              </div>
            </div>

            <Reveal delay={120}>
              <div className="rounded-[2rem] bg-[#14110f] p-7 text-white shadow-2xl md:p-10">
                <p className="text-sm text-white/65">Example bill</p>
                <p className="mt-1 text-2xl font-extrabold">Room 101</p>
                <dl className="mt-8">
                  {EXAMPLE_BILL.map(([label, note, amount]) => (
                    <div key={label} className="flex items-end justify-between gap-4 border-t border-white/15 py-5">
                      <dt>
                        <span className="block font-bold">{label}</span>
                        <span className="text-sm text-white/65">{note}</span>
                      </dt>
                      <dd className="text-lg font-bold tabular-nums">{formatCurrency(amount)}</dd>
                    </div>
                  ))}
                  <div className="flex items-end justify-between gap-4 border-t border-white/15 pt-6">
                    <dt className="font-bold">Total</dt>
                    <dd className="text-4xl font-extrabold text-amber-300"><CountUp value={billTotal} currency /></dd>
                  </div>
                </dl>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="apply" className="mx-auto grid max-w-7xl scroll-mt-20 gap-12 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-24">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <Reveal>
              <h2 className={heading}>Four steps to your room.</h2>
              {!user && <Link href="/register" className={`${primary} mt-8 h-14 px-8`}>Create account</Link>}
            </Reveal>
          </div>
          <div className="relative pl-10">
            <div aria-hidden className="absolute bottom-0 left-0 top-0 w-1 overflow-clip rounded-full bg-gray-200">
              <div className="steps-fill h-full w-full bg-amber-400" />
            </div>
            <ol className="space-y-14">
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <Reveal>
                    <p className="font-bold text-amber-700">Step {i + 1}</p>
                    <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">{title}</h3>
                    <p className="mt-2 text-lg leading-relaxed text-gray-600">{text}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="questions" className="scroll-mt-20 border-t border-gray-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-24">
            <Reveal><h2 className={heading}>Common questions</h2></Reveal>
            <Reveal delay={100}>
              {QUESTIONS.map(([question, answer]) => (
                <details key={question} name="questions" className="faq group border-b border-gray-200">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-bold text-gray-900 [&::-webkit-details-marker]:hidden">
                    {question}
                    <span aria-hidden className="relative h-4 w-4 shrink-0">
                      <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-current" />
                      <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rotate-90 bg-current transition-transform duration-300 group-open:rotate-0" />
                    </span>
                  </summary>
                  <p className="pb-6 leading-relaxed text-gray-600">{answer}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="contact" className="scroll-mt-20 bg-white px-3 pb-3 md:px-8 md:pb-8">
          <Reveal>
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#14110f] px-6 py-16 text-white md:px-16 md:py-24">
              <div aria-hidden className="sign-glow absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400" />
              <div className="relative">
                <h2 className="max-w-2xl text-balance text-4xl font-extrabold tracking-tight md:text-6xl">Come and see it in person.</h2>
                <div className="mt-8 space-y-2 text-lg text-white/80">
                  {property?.propertyAddress && <p>{property.propertyAddress}</p>}
                  {property?.ownerPhone && (
                    <p><a href={`tel:${property.ownerPhone}`} className="font-bold text-amber-300 hover:underline">{property.ownerPhone}</a></p>
                  )}
                </div>
                <a href="#rooms" className={`${onDark} mt-10 h-14 px-8`}>
                  See available rooms
                </a>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-gray-600 md:flex-row md:items-center md:justify-between md:px-10">
          <p className="font-extrabold text-gray-900">{propertyName}</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-gray-900">{label}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
