"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bath,
  ChevronDown,
  CookingPot,
  LayoutDashboard,
  LogIn,
  MapPin,
  Phone,
  ReceiptText,
  Smartphone,
  Wrench,
  Zap,
} from "lucide-react";
import AvailableRooms from "@/components/AvailableRooms";
import { homeFor } from "@/components/DashboardLayout";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { formatCurrency } from "@/lib/format";
import { roomService, settingsService } from "@/services";
import daySign from "../../public/yakubs-home-day.jpg";
import nightSign from "../../public/yakubs-home-night.jpg";

const NAV = [
  ["#rooms", "Rooms"],
  ["#living", "Living here"],
  ["#apply", "How to apply"],
  ["#questions", "Questions"],
  ["#contact", "Contact"],
];

const SERVICES = [
  { icon: ReceiptText, title: "Clear monthly bills", text: "Rent, electricity and any other charge are listed separately, with what is paid and what is due." },
  { icon: Zap, title: "Electricity by the meter", text: "Your bill shows the previous reading, the current reading and the unit rate." },
  { icon: Smartphone, title: "Pay your way", text: "Cash, bKash, Nagad, Rocket or bank. Every confirmed payment gets a receipt you can print." },
  { icon: Wrench, title: "Repairs online", text: "Report a problem from your phone and follow it until it is fixed." },
];

const STEPS = [
  ["Choose a room", "Look through the photos, videos and rent above. No account needed."],
  ["Create an account", "Sign up with your name, email and mobile number."],
  ["Send your application", "Add your NID number, occupation, number of people and move-in date."],
  ["Get the owner's answer", "The decision appears in your account. Once approved, the room is yours."],
];

const QUESTIONS = [
  ["Do I need an account to see the rooms?", "No. Every available room, with its photos, videos and rent, is open to everyone on this page."],
  ["What do I need to apply?", "An account, your NID number, your occupation, the number of people who will stay, and the date you want to move in."],
  ["Is the kitchen and washroom included?", "Each room card shows how many kitchens and washrooms come with that room."],
  ["How do I pay the rent?", "Pay by bKash, Nagad, Rocket or bank and submit the transaction ID in your account, or pay the owner in cash."],
  ["Can I cancel my application?", "Yes. You can cancel it from your account while it is still waiting for an answer."],
];

const heading = "font-serif text-3xl font-bold tracking-tight text-gray-900 md:text-4xl";
const gold =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-300 px-6 py-3 font-semibold text-black transition hover:bg-amber-200";
const outline =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gray-400 px-6 py-3 font-semibold text-gray-900 transition hover:bg-gray-100";

export default function HomePage() {
  const { user, propertyName } = useAuth();
  const rooms = useApi(() => roomService.available());
  const { data: property } = useApi(() => settingsService.property());

  const open = rooms.data ?? [];
  const lowestRent = open.length ? Math.min(...open.map((r) => r.rent)) : null;

  return (
    <div className="bg-[#fbf8f2] dark:bg-(--background)">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-5 sm:gap-6 md:px-10">
          <Link href="/" className="mr-auto whitespace-nowrap font-serif text-xl font-bold text-gray-900">
            {propertyName}
          </Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-sm font-medium text-gray-600 lg:flex">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-amber-600">{label}</a>
            ))}
          </nav>
          <ThemeToggle />
          <Link
            href={user ? homeFor(user.role) : "/login"}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-200"
          >
            {user ? <LayoutDashboard size={16} /> : <LogIn size={16} />}
            {user ? "Dashboard" : "Login"}
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 md:px-10 lg:grid-cols-[5fr_6fr] lg:gap-14 lg:py-20">
          <div>
            <p className="font-serif text-lg italic text-amber-700">Assalamu Alaikum, welcome to {propertyName}</p>
            <h1 className="mt-4 text-balance font-serif text-4xl font-bold leading-tight tracking-tight text-gray-900 md:text-5xl xl:text-6xl">
              Find a room that feels like home.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-gray-600">
              See every open room with its photos, videos and rent before you visit. When one suits you, apply online.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a href="#rooms" className={gold}>
                See available rooms <ArrowRight size={18} />
              </a>
              {!user && <Link href="/register" className={outline}>Create account</Link>}
            </div>

            {lowestRent !== null && (
              <dl className="mt-10 flex gap-10 border-t border-gray-200 pt-6">
                <div>
                  <dt className="text-sm text-gray-500">Open now</dt>
                  <dd className="mt-1 text-2xl font-bold text-gray-900">{open.length} {open.length === 1 ? "room" : "rooms"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Rent from</dt>
                  <dd className="mt-1 text-2xl font-bold text-gray-900">
                    {formatCurrency(lowestRent)}<span className="text-sm font-normal text-gray-500"> / month</span>
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {/* The gold edge echoes the lit frame of the sign. */}
          <div className="relative order-first lg:order-none">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-3xl border-2 border-amber-300" />
            {/* Lazy loading fetches only the picture the current theme shows. */}
            <Image
              src={daySign}
              alt={`The name sign at the gate of ${propertyName} by day`}
              placeholder="blur"
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="relative aspect-video w-full rounded-3xl object-cover shadow-xl lg:aspect-[4/3] dark:hidden"
            />
            <Image
              src={nightSign}
              alt={`The lit name sign at the gate of ${propertyName} at night`}
              placeholder="blur"
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="relative hidden aspect-video w-full rounded-3xl object-cover shadow-xl lg:aspect-[4/3] dark:block"
            />
          </div>
        </section>

        <div className="border-y border-gray-200 bg-white">
          <AvailableRooms rooms={rooms.data} loading={rooms.loading} error={rooms.error} />
        </div>

        <section id="living" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-16 md:px-10 md:py-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <h2 className={heading}>Living here</h2>
              <p className="mt-4 leading-relaxed text-gray-600">
                Once you move in, your bills, payments and repairs are all in one account you can open from your phone.
              </p>
              <p className="mt-6 flex items-center gap-3 text-sm font-medium text-gray-700">
                <CookingPot size={20} className="shrink-0 text-amber-600" />
                <Bath size={20} className="shrink-0 text-amber-600" />
                Kitchen and washroom are shown for each room
              </p>
            </div>
            <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {SERVICES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="border-t border-gray-200 pt-5">
                  <Icon size={24} className="text-amber-600" />
                  <h3 className="mt-3 text-lg font-bold text-gray-900">{title}</h3>
                  <p className="mt-1 leading-relaxed text-gray-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dark like the sign board, in both themes. */}
        <section id="apply" className="scroll-mt-16 bg-[#1a1512] text-white">
          <div className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-20">
            <h2 className="font-serif text-3xl font-bold tracking-tight md:text-4xl">How to apply</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="border-t-2 border-amber-300 pt-5">
                  <span className="font-serif text-3xl font-bold text-amber-300">{i + 1}</span>
                  <h3 className="mt-2 text-lg font-bold">{title}</h3>
                  <p className="mt-1 leading-relaxed text-white/75">{text}</p>
                </li>
              ))}
            </ol>
            {!user && (
              <Link href="/register" className={`${gold} mt-10`}>
                Create account <ArrowRight size={18} />
              </Link>
            )}
          </div>
        </section>

        <section id="questions" className="mx-auto grid max-w-7xl scroll-mt-16 gap-8 px-5 py-16 md:px-10 md:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className={heading}>Common questions</h2>
          <div className="divide-y divide-gray-200 border-y border-gray-200">
            {QUESTIONS.map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-gray-900">
                  {question}
                  <ChevronDown size={20} className="shrink-0 text-gray-500 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-gray-600">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contact" className="scroll-mt-16 border-t border-gray-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-14 md:flex-row md:items-center md:justify-between md:px-10">
            <div>
              <h2 className={heading}>Come and see it</h2>
              <p className="mt-3 text-gray-600">Seeing a room in person is the best way to decide.</p>
            </div>
            <div className="space-y-3 text-lg font-medium text-gray-900">
              {property?.propertyAddress && (
                <p className="flex items-center gap-3"><MapPin size={20} className="shrink-0 text-amber-600" /> {property.propertyAddress}</p>
              )}
              {property?.ownerPhone && (
                <a href={`tel:${property.ownerPhone}`} className="flex items-center gap-3 hover:text-amber-600">
                  <Phone size={20} className="shrink-0 text-amber-600" /> {property.ownerPhone}
                </a>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#1a1512] text-white/75">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm md:flex-row md:items-center md:justify-between md:px-10">
          <p className="font-serif text-lg font-bold text-amber-300">{propertyName}</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-white">{label}</a>
            ))}
            <Link href="/login" className="hover:text-white">Login</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
