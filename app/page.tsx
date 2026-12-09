"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import FilterDropdown, { fieldLabelStyle, selectArrowStyle, selectStyle } from "./FilterDropdown";
import { exerciseRankings } from "./exerciseRankings";
import heroPhoto from "./hero-gym.jpg"; // the gym photo behind the big FITFINDER title

// Each category and piece of equipment from the wger API looks like { id: 10, name: "Abs" }
type Option = { id: number; name: string };
type RankedExercise = {
  id: number;
  name: string;
  score: number;
  description: string; // plain text, "" when wger has no description
  category: string; // the muscle group, like "Chest"
  equipment: string[]; // like ["Barbell", "Bench"], can be empty
};
const exerciseCounts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Use wger's IDs so changing a label does not change the exercise filter.
const muscleDisplayNames: Record<number, string> = {
  2: "Front Delts",
  3: "Serratus",
  7: "Calves (Gastrocnemius)",
  9: "Traps",
  14: "Obliques",
  15: "Calves (Soleus)",
  16: "Lower Back",
};

// Tailwind classes that are used in more than one place below.
const segmentStyle =
  "relative cursor-pointer rounded-full px-3 py-2 text-center text-sm font-semibold text-muted transition-colors hover:text-white has-checked:bg-accent-deep has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:opacity-60";
const alertStyle = "rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger";

async function readPage(response: Response) {
  if (!response.ok) {
    throw new Error(`wger returned HTTP ${response.status}`);
  }

  const json = await response.json();
  if (!json || !Array.isArray(json.results)) {
    throw new Error("wger response is missing a results list");
  }
  return json;
}

async function readResults(response: Response) {
  const page = await readPage(response);
  return page.results;
}

/* wger descriptions are HTML written by its contributors, for example
   "<p>Lie on the bench.</p><ol><li>Lower the bar.</li></ol>".
   We never put that HTML on our page. DOMParser reads it into a separate document
   that is not shown and cannot run scripts, and we copy only the words out of it. */
function htmlToPlainText(html: string) {
  if (!html) return "";

  // Line breaks typed inside the HTML are only spacing, so turn them into spaces first.
  const spacedHtml = html.replaceAll("\r", " ").replaceAll("\n", " ");
  const parsed = new DOMParser().parseFromString(spacedHtml, "text/html");

  // Start each list item with its number (numbered lists) or a bullet.
  for (const item of parsed.body.querySelectorAll("li")) {
    const list = item.parentElement;
    if (list && list.tagName === "OL") {
      const position = Array.from(list.children).indexOf(item) + 1;
      item.prepend(position + ". ");
    } else {
      item.prepend("• ");
    }
  }

  // Put a real line break after every paragraph and list item so they stay on separate lines.
  for (const block of parsed.body.querySelectorAll("p, li, br, div")) {
    block.after("\n");
  }

  // textContent is all of the words without any tags. " " is the &nbsp; space.
  const text = (parsed.body.textContent || "").replaceAll(" ", " ");

  // Tidy up: trim every line and drop the empty ones.
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() !== "") lines.push(line.trim());
  }
  return lines.join("\n");
}

async function loadRankedExercises(url: string) {
  const exercises: RankedExercise[] = [];
  const seenIds = new Set<number>();
  let nextPage: string | null = url;

  // Follow wger's next link until we have checked every matching page.
  while (nextPage) {
    const page = await readPage(await fetch(nextPage));
    for (const exercise of page.results) {
      if (seenIds.has(exercise.id)) continue;

      // The equipment list looks like [{ id: 1, name: "Barbell" }]. We only keep the names.
      const equipmentNames: string[] = [];
      for (const item of exercise.equipment || []) {
        equipmentNames.push(item.name);
      }

      for (const translation of exercise.translations) {
        if (translation.language === 2) {
          exercises.push({
            id: exercise.id,
            name: translation.name,
            score: exerciseRankings[exercise.id] ?? 0,
            // The description is in the same English translation as the name.
            description: htmlToPlainText(translation.description),
            category: exercise.category ? exercise.category.name : "",
            equipment: equipmentNames,
          });
          seenIds.add(exercise.id);
          break;
        }
      }
    }

    nextPage = page.next;
  }

  exercises.sort((first, second) => {
    if (first.score !== second.score) return second.score - first.score;

    const nameOrder = first.name.localeCompare(second.name, "en");
    if (nameOrder !== 0) return nameOrder;

    return first.id - second.id;
  });
  return exercises;
}

// The dumbbell picture, drawn with SVG shapes. Used in the top bar and in the empty state.
function DumbbellIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M9 12h6" />
      <rect x="5.5" y="6.5" width="3.5" height="11" rx="1" />
      <rect x="15" y="6.5" width="3.5" height="11" rx="1" />
      <path d="M2.5 9.5v5M21.5 9.5v5" />
    </svg>
  );
}

/* One exercise card. It is its own component so that every card can remember
   by itself whether its description is opened up or not. */
function ExerciseCard({ exercise }: { exercise: RankedExercise }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCutOff, setIsCutOff] = useState(false);
  // useRef gives us the real <p> element on the page so we can measure it.
  const descriptionBox = useRef<HTMLParagraphElement>(null);

  /* Only show the "Show more" button when some of the text really is hidden.
     While the text is limited to 4 lines, scrollHeight (the height of all the text) is
     bigger than clientHeight (the height we can see) if anything is cut off.
     ResizeObserver runs the check once at the start and again whenever the card changes
     width, because a wider or narrower card wraps the text differently. */
  useEffect(() => {
    const box = descriptionBox.current;
    if (!box || isExpanded) return;

    const observer = new ResizeObserver(() => {
      setIsCutOff(box.scrollHeight > box.clientHeight + 1);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [isExpanded]);

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/40 sm:p-6">
      <h3 className="text-lg font-semibold break-words text-white">{exercise.name}</h3>

      {exercise.description === "" ? (
        <p className="text-sm text-muted/70 italic">No description available.</p>
      ) : (
        <div>
          {/* whitespace-pre-line keeps the line breaks we made in htmlToPlainText.
              line-clamp-4 cuts the text off after 4 lines. */}
          <p
            ref={descriptionBox}
            id={"description-" + exercise.id}
            className={"text-sm leading-6 whitespace-pre-line text-muted " + (isExpanded ? "" : "line-clamp-4")}
          >
            {exercise.description}
          </p>
          {isCutOff && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-controls={"description-" + exercise.id}
              className="mt-2 cursor-pointer rounded text-sm font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {isExpanded ? "Show less" : "Show more"}
            </button>
          )}
        </div>
      )}

      {/* Chips: muscle group in cyan, equipment in gray. mt-auto keeps them at the bottom of the card. */}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {exercise.category !== "" && (
          <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
            {exercise.category}
          </span>
        )}
        {exercise.equipment.map((name) => (
          <span key={name} className="rounded-full border border-border bg-raised px-3 py-1 text-xs font-medium text-foreground/80">
            {name}
          </span>
        ))}
      </div>
    </li>
  );
}

export default function WorkoutGenerator() {
  // lists that come from the API
  const [categories, setCategories] = useState<Option[]>([]); // "option" is made above using key word "type", this
  const [muscles, setMuscles] = useState<Option[]>([]);
  const [equipment, setEquipment] = useState<Option[]>([]);    // makes it so that we do not have to retype the same option more than once

  // what the user picked in each dropdown ("" means "Any")
  const [targetType, setTargetType] = useState("group");
  const [pickedTarget, setPickedTarget] = useState("");
  const [pickedEquipment, setPickedEquipment] = useState("");
  const [exerciseCount, setExerciseCount] = useState("all");

  const [exercises, setExercises] = useState<RankedExercise[]>([]);
  const [message, setMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateFailed, setGenerateFailed] = useState(false); // only used to color the message red
  const [categoryLoadFailed, setCategoryLoadFailed] = useState(false);
  const [muscleLoadFailed, setMuscleLoadFailed] = useState(false);
  const [equipmentLoadFailed, setEquipmentLoadFailed] = useState(false);
  const isIndividual = targetType === "individual";

  /* The "API STATUS" pill in the top bar. It reports on the three dropdown loads in useEffect below.
     A list is empty until wger answers, so "all three lists have items" means every load worked. */
  let apiStatus = "CONNECTING";
  let apiStatusDot = "animate-pulse bg-muted";
  if (categoryLoadFailed && muscleLoadFailed && equipmentLoadFailed) {
    apiStatus = "OFFLINE";
    apiStatusDot = "bg-danger";
  } else if (categoryLoadFailed || muscleLoadFailed || equipmentLoadFailed) {
    apiStatus = "LIMITED"; // some lists loaded and some did not
    apiStatusDot = "bg-warning";
  } else if (categories.length > 0 && muscles.length > 0 && equipment.length > 0) {
    apiStatus = "CONNECTED";
    apiStatusDot = "bg-accent";
  }

  function changeTargetType(type: string) {
    setTargetType(type);
    setPickedTarget("");
    setExercises([]);
    setMessage("");
    setGenerateFailed(false);
  }

  function generateWorkout() {
    if (isGenerating) return;
    // language=2 means English. limit=100 sets the page size.
    let url = "https://wger.de/api/v2/exerciseinfo/?language=2&limit=100";

    // only add a filter if the user picked something (the API breaks on empty filters)
    if (pickedTarget !== "") {
      if (isIndividual) {
        url = url + "&muscles=" + pickedTarget;
      } else {
        url = url + "&category=" + pickedTarget;
      }
    }
    if (pickedEquipment !== "") {
      url = url + "&equipment=" + pickedEquipment;
    }

    setIsGenerating(true);
    setGenerateFailed(false);
    setExercises([]);
    setMessage("Loading...");

    loadRankedExercises(url)
      .then((matches) => {
        if (exerciseCount === "all") {
          setExercises(matches);
        } else {
          setExercises(matches.slice(0, Number(exerciseCount)));
        }

        if (matches.length === 0) {
          setMessage("No exercises found. Try different filters.");
        } else {
          setMessage("");
        }
      })
      .catch((error) => {
        console.error(error);
        setGenerateFailed(true);
        setMessage("Could not load exercises. Try again.");
      })
      .finally(() => {
        setIsGenerating(false);
      });
  }

  /* useEffect runs the code inside it once, right after the page first shows up.
     We use it to load the dropdown options from the API without needing a button. */
  useEffect(() => {
    fetch("https://wger.de/api/v2/exercisecategory/")
      .then(readResults)
      .then(setCategories)
      .catch((error) => {
        console.error(error);
        setCategoryLoadFailed(true);
      });

    fetch("https://wger.de/api/v2/muscle/?limit=100")
      .then(readResults)
      .then((results) => {
        const options: Option[] = [];
        for (const muscle of results) {
          const name = muscleDisplayNames[muscle.id] || muscle.name_en || muscle.name;
          options.push({ id: muscle.id, name });
        }

        // Older wger responses may omit Lower Back.
        if (!options.some((muscle) => muscle.id === 16)) {
          options.push({ id: 16, name: muscleDisplayNames[16] });
        }

        options.sort((first, second) => first.name.localeCompare(second.name, "en"));
        setMuscles(options);
      })
      .catch((error) => {
        console.error(error);
        setMuscleLoadFailed(true);
      });

    fetch("https://wger.de/api/v2/equipment/")
      .then(readResults)
      .then(setEquipment)
      .catch((error) => {
        console.error(error);
        setEquipmentLoadFailed(true);
      });
  }, []);

  return (
    <div className="flex flex-1 flex-col">
      {/* ---------- Top bar: logo, version and API status ---------- */}
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <DumbbellIcon className="size-8 -rotate-45 text-accent" />
            <span className="text-xl font-extrabold tracking-wide text-white">FITFINDER</span>
            <span className="rounded-full border border-border bg-raised px-2.5 py-0.5 text-xs font-medium text-muted max-sm:hidden">
              v1.0.4
            </span>
          </div>

          <p className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold tracking-widest">
            <span aria-hidden="true" className={"size-2 rounded-full " + apiStatusDot} />
            {/* On small phones the words "API STATUS:" are hidden to save room, but screen readers still read them. */}
            <span className="text-muted max-sm:sr-only">API STATUS:</span>
            <span className="text-white">{apiStatus}</span>
          </p>
        </div>
      </header>

      {/* ---------- Hero band ---------- */}
      <section className="relative isolate overflow-hidden border-b border-border">
        {/* The background photo, with dark layers on top of it so the title is easy to read.
            aria-hidden because it is only decoration. */}
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          {/* Image (from next/image) sends a smaller copy of the photo that fits the screen, instead of
              the full 3 MB file. fill stretches it over the whole band, object-cover crops it instead of
              squashing it, and object-[center_28%] picks which strip of the photo shows (the ceiling lights). */}
          <Image
            src={heroPhoto}
            alt=""
            fill
            sizes="100vw"
            preload
            placeholder="blur"
            className="object-cover object-[center_28%]"
          />
          {/* A light dark tint over the whole photo. */}
          <div className="absolute inset-0 bg-background/20" />
          {/* A stronger dark fade behind the text, on the left side. On phones the text
              covers the full width, so the whole photo gets darker (max-sm). */}
          <div className="absolute inset-0 bg-linear-to-r from-background from-10% via-background/80 via-40% to-transparent to-75% max-sm:via-background/85 max-sm:to-background/60" />
          {/* Fades the bottom edge into the page. */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-background/80 to-transparent" />
        </div>

        {/* text-shadow puts a soft dark edge around the letters, so they stay readable on top of the photo. */}
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <h1 className="text-5xl font-extrabold tracking-tight text-white text-shadow-lg text-shadow-background sm:text-6xl lg:text-7xl">
            FITFINDER
          </h1>
          <p className="mt-2 text-2xl font-semibold text-accent text-shadow-md text-shadow-background sm:text-3xl">
            Workout Generator
          </p>
          <p className="mt-5 text-xs tracking-[0.2em] text-foreground/80 uppercase text-shadow-sm text-shadow-background sm:text-sm">
            API-powered fitness engine // Bespoke routine builder
          </p>
        </div>
      </section>

      {/* ---------- Main area: filters on the left, workout on the right (stacked on phones) ---------- */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[22rem_1fr] lg:px-8 lg:py-10">
        <section
          aria-labelledby="configure-heading"
          className="rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:sticky lg:top-6"
        >
          <h2 id="configure-heading" className="flex items-center gap-2.5 text-sm font-bold tracking-widest text-white uppercase">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            01 / Configure Workout
          </h2>

          <fieldset disabled={isGenerating} aria-label="Workout filters" className="mt-6 min-w-0">
            <div className="flex flex-col gap-5">
              <fieldset className="min-w-0">
                <legend className={fieldLabelStyle + " mb-2"}>Target Type</legend>
                {/* These are still normal radio buttons. The round inputs are hidden with sr-only
                    and the labels are styled as two pills. has-checked colors the picked one. */}
                <div className="grid grid-cols-2 gap-1 rounded-full border border-border bg-background p-1">
                  <label className={segmentStyle}>
                    <input
                      type="radio"
                      name="target-type"
                      className="sr-only"
                      checked={!isIndividual}
                      onChange={() => changeTargetType("group")}
                    />
                    Muscle Group
                  </label>
                  <label className={segmentStyle}>
                    <input
                      type="radio"
                      name="target-type"
                      className="sr-only"
                      checked={isIndividual}
                      onChange={() => changeTargetType("individual")}
                    />
                    Individual Muscle
                  </label>
                </div>
              </fieldset>

              <div className="flex flex-col gap-2">
                <FilterDropdown
                  label={isIndividual ? "Individual muscle" : "Muscle group"}
                  options={isIndividual ? muscles : categories}
                  value={pickedTarget}
                  onPick={setPickedTarget}
                />
                {!isIndividual && categoryLoadFailed && (
                  <p role="alert" className={alertStyle}>Could not load muscle groups. Reload the page to retry.</p>
                )}
                {isIndividual && muscleLoadFailed && (
                  <p role="alert" className={alertStyle}>Could not load individual muscles. Reload the page to retry.</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <FilterDropdown
                  label="Equipment"
                  options={equipment}
                  value={pickedEquipment}
                  onPick={setPickedEquipment}
                />
                {equipmentLoadFailed && (
                  <p role="alert" className={alertStyle}>Could not load equipment. Reload the page to retry.</p>
                )}
              </div>

              {/* Same look as FilterDropdown, using the styles it exports. */}
              <label className="flex flex-col gap-2">
                <span className={fieldLabelStyle}>Number of exercises</span>
                <span className={selectArrowStyle}>
                  <select
                    value={exerciseCount}
                    onChange={(event) => setExerciseCount(event.target.value)}
                    className={selectStyle}
                  >
                    <option value="all">All</option>
                    {exerciseCounts.map((count) => (
                      <option key={count} value={count}>{count}</option>
                    ))}
                  </select>
                </span>
              </label>

              <button
                onClick={generateWorkout}
                className="mt-1 w-full cursor-pointer rounded-lg bg-accent px-5 py-3 text-base font-semibold text-background transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:brightness-90 disabled:cursor-wait disabled:opacity-60"
              >
                {isGenerating ? "Generating..." : "Generate Workout"}
              </button>
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="results-heading" className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="results-heading" className="text-2xl font-bold text-white sm:text-3xl">Generated Workout</h2>
            {exercises.length > 0 && (
              <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">
                {exercises.length} {exercises.length === 1 ? "Exercise" : "Exercises"}
              </span>
            )}
          </div>

          {/* The <p role="status"> always stays on the page so screen readers announce new messages.
              The visible box inside it only exists while there is a message to show. */}
          <p role="status">
            {message !== "" && (
              <span
                className={
                  "mt-6 flex items-center gap-3 rounded-2xl border px-5 py-4 text-sm " +
                  (generateFailed ? "border-danger/40 bg-danger/10 text-danger" : "border-border bg-surface text-muted")
                }
              >
                {isGenerating && (
                  <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                )}
                {message}
              </span>
            )}
          </p>

          {/* Empty state: shown before the first workout is generated. */}
          {exercises.length === 0 && message === "" && (
            <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <DumbbellIcon className="size-10 -rotate-45 text-muted" />
              <p className="mt-4 text-lg font-semibold text-white">No workout yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Choose a target and equipment, then press Generate Workout to see your exercises here.
              </p>
            </div>
          )}

          {exercises.length > 0 && (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:gap-6">
              {exercises.map((exercise) => (
                <ExerciseCard key={exercise.id} exercise={exercise} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
