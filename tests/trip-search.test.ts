import test from "node:test";
import assert from "node:assert/strict";
import { defaultFilters, filterRentals } from "../src/lib/directory";
import { samples } from "../src/lib/samples";
import { understandTrip } from "../src/lib/trip-search";
import { startVoice, type Recognition } from "../src/lib/voice";

const trip = (phrase: string, date = 15) =>
  understandTrip(phrase, samples, new Date(2026, 11, date, 19, 30));
const search = (phrase: string) =>
  filterRentals(samples, trip(phrase), []).map((item) => item.name);

test("the beach chair prompt uses the directory quantity, location and date filters", () => {
  const phrase = "Two beach chairs in San Diego this weekend";
  const filters = trip(phrase);
  assert.deepEqual(filters, {
    ...defaultFilters,
    what: "beach chairs",
    where: "San Diego",
    quantity: "2",
    from: "2026-12-19",
    to: "2026-12-20",
  });
  assert.deepEqual(search(phrase), ["Beach chair set"]);
  assert.deepEqual(search(phrase.replace("Two", "Five")), []);
  const unavailable = {
    ...samples[0],
    blockedFrom: "2026-12-20",
    blockedTo: "2026-12-21",
  };
  assert.deepEqual(filterRentals([unavailable], filters, []), []);
});

test("delivery and pickup apply to host handoff, even when the location comes first", () => {
  assert.deepEqual(search("A stroller delivered in Orlando tomorrow"), [
    "Full-size stroller",
  ]);
  assert.deepEqual(search("Stroller in Orlando for pickup on Sunday"), []);
  const filters = trip(
    "In Orlando, Florida I need a crib delivered to my hotel next week",
  );
  assert.deepEqual(filters, {
    ...defaultFilters,
    where: "Orlando, FL",
    what: "crib",
    method: "delivery",
    from: "2026-12-21",
    to: "2026-12-27",
  });
});

test("city and ZIP are not mixed into the gear field", () => {
  assert.deepEqual(
    search("Two beach chairs in San Diego California this weekend"),
    ["Beach chair set"],
  );
  assert.deepEqual(search("a stroller in Orlando FL 32801-1234"), [
    "Full-size stroller",
  ]);
  assert.deepEqual(trip("32801"), { ...defaultFilters, where: "32801" });
  assert.deepEqual(
    trip("a stroller near 32801 from Friday to Sunday for under $25"),
    {
      ...defaultFilters,
      what: "stroller",
      where: "32801",
      from: "2026-12-18",
      to: "2026-12-20",
      max: "25",
    },
  );
  assert.equal(
    trip("a mountain bike in key west, florida").where,
    "Key West, FL",
  );
});

test("plain gear, brands and dimensions stay searchable", () => {
  assert.deepEqual(trip("stroller"), { ...defaultFilters, what: "stroller" });
  assert.equal(
    trip("a Yeti cooler for pickup in Miami Beach").what,
    "Yeti cooler",
  );
  assert.equal(trip("a 4-person tent in Denver").quantity, "");
  assert.deepEqual(search("a 4-person tent in Denver"), [
    "4-person camping tent",
  ]);
  assert.deepEqual(
    search("something to keep our drinks cold in San Diego tomorrow"),
    ["Weekend cooler"],
  );
  assert.deepEqual(
    search("I want to rent two bicycles near Miami next weekend"),
    ["Beach cruiser bike"],
  );
  assert.deepEqual(trip(""), defaultFilters);
});

test("a trip with two kinds of gear returns both types of listings", () => {
  assert.deepEqual(search("A crib and a stroller in Orlando tomorrow"), [
    "Full-size stroller",
    "Full-size wooden crib",
  ]);
  assert.deepEqual(search("a medium Yeti cooler in San Diego"), [
    "Weekend cooler",
  ]);
  assert.deepEqual(search("a large Yeti cooler in San Diego"), []);
  assert.deepEqual(search("two bikes in Miami FL next weekend"), [
    "Beach cruiser bike",
  ]);
});

test("spoken prices, durations and date ranges use local calendar dates", () => {
  assert.deepEqual(
    trip(
      "a cooler in San Diego for three days starting tomorrow under twenty-five dollars a day",
    ),
    {
      ...defaultFilters,
      what: "cooler",
      where: "San Diego",
      from: "2026-12-16",
      to: "2026-12-18",
      max: "25",
    },
  );
  assert.deepEqual(trip("tent in Denver June 5-8"), {
    ...defaultFilters,
    what: "tent",
    where: "Denver",
    from: "2027-06-05",
    to: "2027-06-08",
  });
  assert.deepEqual(trip("this weekend", 19), {
    ...defaultFilters,
    from: "2026-12-19",
    to: "2026-12-20",
  });
  assert.deepEqual(trip("this weekend", 20), {
    ...defaultFilters,
    from: "2026-12-20",
    to: "2026-12-20",
  });
  assert.deepEqual(trip("next weekend", 19), {
    ...defaultFilters,
    from: "2026-12-26",
    to: "2026-12-27",
  });
});

function simulatedBrowser() {
  const calls: string[] = [];
  const hints: string[] = [];
  const phrases: string[] = [];
  let recognition: Recognition;
  class Speech implements Recognition {
    lang = "";
    continuous = true;
    interimResults = false;
    onstart!: Recognition["onstart"];
    onerror!: Recognition["onerror"];
    onend!: Recognition["onend"];
    onresult!: Recognition["onresult"];
    start() {
      recognition = this;
      this.onstart();
    }
    stop() {
      calls.push("stop");
      this.onend();
    }
    abort() {
      calls.push("abort");
      this.onerror({ error: "aborted" });
    }
  }
  const session = startVoice(
    { webkitSpeechRecognition: Speech },
    () => calls.push("started"),
    (phrase) => phrases.push(phrase),
    (hint) => hints.push(hint),
  );
  const say = (transcript: string, isFinal: boolean) =>
    recognition.onresult({ results: [{ 0: { transcript }, isFinal }] });
  return {
    hints,
    calls,
    phrases,
    session,
    say,
    deny: () => recognition.onerror({ error: "not-allowed" }),
  };
}

test("browser voice session transcribes interim and final phrases, then releases the mic", () => {
  const browser = simulatedBrowser();
  browser.say("two beach", false);
  browser.say("two beach chairs in San Diego this weekend", true);
  assert.deepEqual(browser.calls, ["started", "stop"]);
  assert.deepEqual(browser.hints, [""]);
  assert.equal(browser.phrases.length, 2);
  assert.deepEqual(search(browser.phrases[1]), ["Beach chair set"]);
});

test("closing or typing cancels voice and late speech cannot overwrite edits", () => {
  const browser = simulatedBrowser();
  browser.session?.abort();
  browser.say("old result", true);
  assert.deepEqual(browser.calls, ["started", "abort"]);
  assert.deepEqual(browser.phrases, []);
  assert.deepEqual(browser.hints, []);
});

test("blocked and unsupported microphones give a typing fallback", () => {
  const browser = simulatedBrowser();
  browser.deny();
  assert.match(browser.hints[0], /type below/i);
  const hints: string[] = [];
  startVoice(
    {},
    () => assert.fail(),
    () => assert.fail(),
    (hint) => hints.push(hint),
  );
  assert.match(hints[0], /type/i);
});
