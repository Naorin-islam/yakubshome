"use client";

import { useState } from "react";
import Link from "next/link";
import { Anek_Bangla } from "next/font/google";
import Building from "@/components/Building";
import CountUp from "@/components/CountUp";
import { homeFor } from "@/components/DashboardLayout";
import Reveal from "@/components/Reveal";
import RoomBrowser from "@/components/RoomBrowser";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { formatCurrency } from "@/lib/format";
import { roomService, settingsService } from "@/services";
import type { PublicRoom } from "@/types";
import "./home.css";

// Drawn for Bangla and Latin together, so the taka sign matches the numbers.
const anek = Anek_Bangla({ subsets: ["latin", "bengali"] });

const NAV = [
  ["#rooms", "Rooms"],
  ["#bills", "Bills"],
  ["#apply", "How to apply"],
  ["#questions", "Questions"],
  ["#contact", "Contact"],
];

const SERVICES = [
  ["Pay the way you like", "Cash, bKash, Nagad, Rocket or bank. You get a receipt for every confirmed payment."],
  ["Report repairs online", "Say what is broken and follow it until it is fixed."],
  ["Complain in private", "Only you, the owner and the admin can read a complaint."],
];

const RENT = 8000;
const METER = { before: 1240, now: 1360, unitPrice: 9 };
const ELECTRICITY = (METER.now - METER.before) * METER.unitPrice;

const STEPS = [
  ["Choose a room", "Look at the photos and the rent."],
  ["Create an account", "Name, email and mobile number."],
  ["Apply", "Add your NID, job and move-in date."],
  ["Get the answer", "The owner replies in your account."],
];

const QUESTIONS = [
  ["Do I need an account to see the rooms?", "No. Every open room is on this page for everyone."],
  ["What do I need to apply?", "An account, your NID number, your occupation, how many people will stay and your move-in date."],
  ["How do I pay the rent?", "Send it by bKash, Nagad, Rocket or bank and enter the transaction ID in your account, or pay the owner in cash."],
  ["Can I cancel my application?", "Yes, until the owner has answered it."],
];

const wrap = "mx-auto w-full max-w-[84rem] px-5 md:px-10";
const heading = "text-balance text-4xl font-bold leading-[1.05] md:text-6xl";

export default function HomePage() {
  const { user, propertyName } = useAuth();
  const { data, loading, error } = useApi(() => roomService.available());
  const { data: property } = useApi(() => settingsService.property());
  const [selectedId, setSelectedId] = useState<number>();

  const rooms = data ?? [];
  const selected = rooms.find((r) => r.id === selectedId) ?? rooms[0] ?? null;

  function choose(room: PublicRoom) {
    setSelectedId(room.id);
    // On a phone the details are out of view of both the house and the list.
    if (matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("room-details")?.scrollIntoView();
    }
  }

  return (
    <div className={`home ${anek.className}`}>
      <header className="site-header">
        <div className={`${wrap} flex h-18 items-center gap-4 sm:gap-7`}>
          <Link href="/" className="mr-auto whitespace-nowrap text-2xl font-bold">{propertyName}</Link>
          <nav aria-label="Page sections" className="hidden gap-7 text-lg font-medium lg:flex">
            {NAV.map(([href, label]) => <a key={href} href={href} className="text-link">{label}</a>)}
          </nav>
          <ThemeToggle />
          <Link href={user ? homeFor(user.role) : "/login"} className="button solid small">
            {user ? "Dashboard" : "Login"}
          </Link>
        </div>
      </header>

      <main>
        <section className="street">
          <div aria-hidden className="sky">
            <span className="orb" />
            <span className="cloud one" />
            <span className="cloud two" />
            <span className="stars" />
          </div>
          <div className={`${wrap} relative grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-16`}>
            <div className="pt-8 lg:self-center lg:pb-24 lg:pt-0">
              <h1 className="text-[clamp(3.25rem,7vw,6.5rem)] font-extrabold leading-[0.92] tracking-tight">
                Pick a window. See the room.
              </h1>
              <p className="mt-5 max-w-md text-xl">
                Every lit window is a room you can rent now. You don&apos;t need an account to look.
              </p>
              <div aria-live="polite" className="mt-8 min-h-40">
                {selected ? (
                  <div key={selected.id} className="room-swap">
                    <p className="text-3xl font-bold">Room {selected.roomNumber}</p>
                    <p className="mt-1 text-xl">
                      {selected.roomType} on the {selected.floor.toLowerCase()}, {formatCurrency(selected.rent)} a month
                    </p>
                    <a href="#rooms" className="button solid mt-5">See room {selected.roomNumber}</a>
                  </div>
                ) : (
                  <p className="text-xl">
                    {loading ? "Turning on the lights..." : error || "Every room is taken right now. Please check again later."}
                  </p>
                )}
              </div>
            </div>
            <Building name={propertyName} rooms={rooms} selectedId={selected?.id} onSelect={choose} />
          </div>
        </section>

        <section id="rooms" className={`${wrap} scroll-mt-16 py-20 md:py-28`}>
          <h2 className={`${heading} mb-12`}>
            {rooms.length > 0 ? <><CountUp value={rooms.length} /> {rooms.length === 1 ? "room is" : "rooms are"} open</> : "Open rooms"}
          </h2>
          <RoomBrowser rooms={rooms} loading={loading} error={error} selected={selected} onSelect={choose} />
        </section>

        <section id="bills" className="tint scroll-mt-16">
          <div className={`${wrap} grid items-center gap-14 py-20 md:py-28 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-28`}>
            <Reveal className="slip-holder">
              <div className="slip">
                <p className="text-2xl font-bold">Example bill</p>
                <dl className="mt-6 space-y-3 text-lg">
                  <div><dt>Rent</dt><dd>{formatCurrency(RENT)}</dd></div>
                  <div><dt>Meter last month</dt><dd>{METER.before}</dd></div>
                  <div><dt>Meter this month</dt><dd>{METER.now}</dd></div>
                  <div><dt>{METER.now - METER.before} units at {formatCurrency(METER.unitPrice)}</dt><dd>{formatCurrency(ELECTRICITY)}</dd></div>
                  <div className="slip-total"><dt>Total</dt><dd><CountUp value={RENT + ELECTRICITY} currency /></dd></div>
                </dl>
              </div>
            </Reveal>
            <div>
              <h2 className={heading}>A bill you can check yourself</h2>
              <p className="mt-5 max-w-xl text-xl">
                Rent and electricity are separate, and both meter readings are on every bill.
              </p>
              <dl className="mt-12 grid gap-x-12 gap-y-8 sm:grid-cols-2">
                {SERVICES.map(([title, text]) => (
                  <div key={title}>
                    <dt className="text-2xl font-bold">{title}</dt>
                    <dd className="mt-1 text-lg">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section id="apply" className="scroll-mt-16 overflow-x-clip pt-20 md:pt-28">
          <div className={wrap}>
            <div className="relative z-1 lg:max-w-[48%]">
              <h2 className={heading}>Four steps to your door</h2>
              {!user && <Link href="/register" className="button solid mt-7">Create account</Link>}
            </div>
            <Reveal className="stairs">
              <ol>
                {STEPS.map(([title, text], i) => (
                  <li key={title}>
                    <div className="stair-text">
                      <h3 className="text-2xl font-bold">{title}</h3>
                      <p className="text-lg">{text}</p>
                    </div>
                    <span aria-hidden className="stair">{i + 1}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        <section id="questions" className="tint scroll-mt-16">
          <div className={`${wrap} grid gap-10 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-20`}>
            <h2 className={heading}>Questions people ask</h2>
            <div>
              {QUESTIONS.map(([question, answer]) => (
                <details key={question} name="questions" className="question">
                  <summary>{question}</summary>
                  <p className="max-w-prose pb-6 text-lg">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="ground scroll-mt-16">
        <div className={`${wrap} py-20 md:py-24`}>
          <h2 className={heading}>Come and see it</h2>
          <address className="mt-6 space-y-1 text-2xl not-italic">
            {property?.propertyAddress && <p>{property.propertyAddress}</p>}
            {property?.ownerPhone && <p><a href={`tel:${property.ownerPhone}`} className="font-bold underline underline-offset-4">{property.ownerPhone}</a></p>}
          </address>
          <div className="mt-16 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-4 text-lg">
            <p className="font-bold">{propertyName}</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2">
              {NAV.map(([href, label]) => <a key={href} href={href} className="text-link">{label}</a>)}
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
