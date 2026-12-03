"use client";
import { useState, useEffect } from "react";
import FilterDropdown from "./FilterDropdown";
import { exerciseRankings } from "./exerciseRankings";

// Each category and piece of equipment from the wger API looks like { id: 10, name: "Abs" }
type Option = { id: number; name: string };
type RankedExercise = { id: number; name: string; score: number };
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

async function loadRankedExercises(url: string) {
  const exercises: RankedExercise[] = [];
  const seenIds = new Set<number>();
  let nextPage: string | null = url;

  // Follow wger's next link until we have checked every matching page.
  while (nextPage) {
    const page = await readPage(await fetch(nextPage));
    for (const exercise of page.results) {
      if (seenIds.has(exercise.id)) continue;

      for (const translation of exercise.translations) {
        if (translation.language === 2) {
          exercises.push({
            id: exercise.id,
            name: translation.name,
            score: exerciseRankings[exercise.id] ?? 0,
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
  const [categoryLoadFailed, setCategoryLoadFailed] = useState(false);
  const [muscleLoadFailed, setMuscleLoadFailed] = useState(false);
  const [equipmentLoadFailed, setEquipmentLoadFailed] = useState(false);
  const isIndividual = targetType === "individual";

  function changeTargetType(type: string) {
    setTargetType(type);
    setPickedTarget("");
    setExercises([]);
    setMessage("");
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
    <div>
      <h1>FitFinder</h1>
      <h2>Workout Generator</h2>

      <fieldset disabled={isGenerating} aria-label="Workout filters">
        <fieldset>
          <legend>Target Type</legend>
          <label>
            <input
              type="radio"
              name="target-type"
              checked={!isIndividual}
              onChange={() => changeTargetType("group")}
            />
            Muscle Group
          </label>
          <label>
            <input
              type="radio"
              name="target-type"
              checked={isIndividual}
              onChange={() => changeTargetType("individual")}
            />
            Individual Muscle
          </label>
        </fieldset>

        <FilterDropdown
          label={isIndividual ? "Individual muscle:" : "Muscle group:"}
          options={isIndividual ? muscles : categories}
          value={pickedTarget}
          onPick={setPickedTarget}
        />
        {!isIndividual && categoryLoadFailed && (
          <p role="alert">Could not load muscle groups. Reload the page to retry.</p>
        )}
        {isIndividual && muscleLoadFailed && (
          <p role="alert">Could not load individual muscles. Reload the page to retry.</p>
        )}

        <FilterDropdown
          label="Equipment:"
          options={equipment}
          value={pickedEquipment}
          onPick={setPickedEquipment}
        />
        {equipmentLoadFailed && (
          <p role="alert">Could not load equipment. Reload the page to retry.</p>
        )}

        <label>
          Number of exercises:
          <select value={exerciseCount} onChange={(event) => setExerciseCount(event.target.value)}>
            <option value="all">All</option>
            {exerciseCounts.map((count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
        </label>

        <button onClick={generateWorkout}>Generate Workout</button>
      </fieldset>

      <p role="status">{message}</p>

      <ul>
        {exercises.map((exercise) => (
          <li key={exercise.id}>{exercise.name}</li>
        ))}
      </ul>
    </div>
  );
}
