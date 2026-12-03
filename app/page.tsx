"use client";
import { useState, useEffect } from "react";
import FilterDropdown from "./FilterDropdown";

// Each category and piece of equipment from the wger API looks like { id: 10, name: "Abs" }
type Option = { id: number; name: string };

async function readResults(response: Response) {
  if (!response.ok) {
    throw new Error(`wger returned HTTP ${response.status}`);
  }

  const json = await response.json();
  if (!json || !Array.isArray(json.results)) {
    throw new Error("wger response is missing a results list");
  }
  return json.results;
}

export default function WorkoutGenerator() {
  // lists that come from the API
  const [categories, setCategories] = useState<Option[]>([]); // "option" is made above using key word "type", this
  const [equipment, setEquipment] = useState<Option[]>([]);    // makes it so that we do not have to retype the same option more than once

  // what the user picked in each dropdown ("" means "Any")
  const [pickedCategory, setPickedCategory] = useState("");
  const [pickedEquipment, setPickedEquipment] = useState("");

  // the exercise names we get back after clicking "Generate Workout"
  const [exerciseNames, setExerciseNames] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [categoryLoadFailed, setCategoryLoadFailed] = useState(false);
  const [equipmentLoadFailed, setEquipmentLoadFailed] = useState(false);

  function generateWorkout() {
    if (isGenerating) return;
    // language=2 means English. limit=100 means "give me up to 100 exercises"
    let url = "https://wger.de/api/v2/exerciseinfo/?language=2&limit=100";

    // only add a filter if the user picked something (the API breaks on empty filters)
    if (pickedCategory !== "") {
      url = url + "&category=" + pickedCategory;
    }
    if (pickedEquipment !== "") {
      url = url + "&equipment=" + pickedEquipment;
    }

    setIsGenerating(true);
    setExerciseNames([]);
    setMessage("Loading...");

    fetch(url)
      .then(readResults)
      .then((exercises) => {
        /* Each exercise has a "translations" list with its name in many languages.
           We loop through and keep only the English one (language 2). */
        const names: string[] = [];
        for (const exercise of exercises) {
          for (const translation of exercise.translations) {
            if (translation.language === 2) {
              names.push(translation.name);
            }
          }
        }

        setExerciseNames(names);
        if (names.length === 0) {
          setMessage("No exercises found. Try different filters.");
        } else {
          setMessage("");
        }
      })
      .catch((error) => {
        console.error(error);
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

    fetch("https://wger.de/api/v2/equipment/")
      .then(readResults)
      .then(setEquipment)
      .catch((error) => {
        console.error(error);
        setEquipmentLoadFailed(true);
      });
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <header className="text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Fit<span className="text-brand-600 dark:text-brand-400">Finder</span>
        </h1>
        <h2 className="mt-2 text-lg text-muted">Workout Generator</h2>
      </header>

      <fieldset
        disabled={isGenerating}
        aria-label="Workout filters"
        className="grid gap-5 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:grid-cols-2 sm:p-8"
      >
        <div className="flex flex-col gap-2">
          <FilterDropdown
            label="Muscle group:"
            options={categories}
            value={pickedCategory}
            onPick={setPickedCategory}
          />
          {categoryLoadFailed && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
              Could not load muscle groups. Reload the page to retry.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <FilterDropdown
            label="Equipment:"
            options={equipment}
            value={pickedEquipment}
            onPick={setPickedEquipment}
          />
          {equipmentLoadFailed && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
              Could not load equipment. Reload the page to retry.
            </p>
          )}
        </div>

        <button
          onClick={generateWorkout}
          className="cursor-pointer rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:bg-brand-900 disabled:cursor-wait disabled:opacity-70 sm:col-span-2"
        >
          {isGenerating ? "Generating..." : "Generate Workout"}
        </button>
      </fieldset>

      <p role="status" className="text-center text-muted empty:hidden">
        {message}
      </p>

      {exerciseNames.length > 0 && (
        <section aria-label="Exercises" className="flex flex-col gap-4">
          <p className="text-sm font-medium text-muted">
            {exerciseNames.length} exercise{exerciseNames.length === 1 ? "" : "s"} found
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {exerciseNames.map((name, index) => (
              <li
                key={name}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-100">
                  {index + 1}
                </span>
                <span className="font-medium">{name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
