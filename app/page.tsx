"use client";
import { useState, useEffect } from "react";
import FilterDropdown from "./FilterDropdown";

// Each category and piece of equipment from the wger API looks like { id: 10, name: "Abs" }
type Option = { id: number; name: string };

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

  function generateWorkout() {
    // language=2 means English. limit=100 means "give me up to 100 exercises"
    let url = "https://wger.de/api/v2/exerciseinfo/?language=2&limit=100";

    // only add a filter if the user picked something (the API breaks on empty filters)
    if (pickedCategory !== "") {
      url = url + "&category=" + pickedCategory;
    }
    if (pickedEquipment !== "") {
      url = url + "&equipment=" + pickedEquipment;
    }

    setMessage("Loading...");

    fetch(url)
      .then((response) => response.json())
      .then((json) => {
        console.log(json);

        /* Each exercise has a "translations" list with its name in many languages.
           We loop through and keep only the English one (language 2). */
        const names: string[] = [];
        for (const exercise of json.results) {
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
        setMessage("Something went wrong. Try again.");
      });
  }

  /* useEffect runs the code inside it once, right after the page first shows up.
     We use it to load the dropdown options from the API without needing a button. */
  useEffect(() => {
    fetch("https://wger.de/api/v2/exercisecategory/")
      .then((response) => response.json())
      .then((json) => {
        console.log(json);
        // the list is inside json.results
        setCategories(json.results);
      })
      .catch((error) => {
        console.error(error);
      });

    fetch("https://wger.de/api/v2/equipment/")
      .then((response) => response.json())
      .then((json) => {
        setEquipment(json.results);
      })
      .catch((error) => {
        console.error(error);
      });
  }, []);

  return (
    <div>
      <h1>FitFinder</h1>
      <h2>Workout Generator</h2>

      <FilterDropdown
        label="Muscle group:"
        options={categories}
        value={pickedCategory}
        onPick={setPickedCategory}
      />

      <FilterDropdown
        label="Equipment:"
        options={equipment}
        value={pickedEquipment}
        onPick={setPickedEquipment}
      />

      <button onClick={generateWorkout}>Generate Workout</button>

      <p>{message}</p>

      <ul>
        {exerciseNames.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
