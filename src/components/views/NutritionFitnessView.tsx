import React, { useEffect, useState } from 'react';
import { Apple, Check, Dumbbell, Play, Pause, RotateCcw, Utensils } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { AnimatedExerciseFigure, FileUploadBox } from '../common/VisualWidgets';
import { apiFetch } from '../../lib/apiClient';

export const NutritionFitnessView: React.FC = () => {
  const { activeProfile, profileSummaryText, language, foodLogs, addFoodLog } = useHealth();

  const [subTab, setSubTab] = useState<'food' | 'nutrition' | 'workout'>('food');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 5. Food Recognition
  const [foodFile, setFoodFile] = useState<{ data: string; mime: string; name: string } | null>(null);
  const [mealDesc, setMealDesc] = useState('');
  const [foodResult, setFoodResult] = useState<{
    mealTitle: string;
    detectedItems: Array<{ name: string; portion: string; calories: number }>;
    totalCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    sugarG: number;
    nutritionScore?: number;
    healthierAlternatives: string[];
    dietaryNotes?: string;
  } | null>(null);

  // 6. Nutrition Coach
  const [dietGoal, setDietGoal] = useState('Balanced heart-healthy & steady energy');
  const [nutritionPlan, setNutritionPlan] = useState<{
    dailyCalorieTarget: number;
    waterTargetLiters: number;
    meals: Array<{ slot: string; time: string; title: string; calories: number; proteinG?: number; notes?: string }>;
    groceryList: string[];
    recipes: Array<{ name: string; prepTime: string; ingredients: string[]; steps: string[] }>;
  } | null>(null);
  const [checkedGrocery, setCheckedGrocery] = useState<Record<string, boolean>>({});

  // 7. Workout Coach
  const [injuryFilter, setInjuryFilter] = useState('None (Full Mobility)');
  const [workoutPlan, setWorkoutPlan] = useState<{
    planTitle: string;
    adjustmentNote: string;
    durationMinutes: number;
    exercises: Array<{
      name: string;
      setsReps: string;
      durationSec: number;
      animationKey: string;
      injurySafeNote?: string;
      instructions: string;
    }>;
  } | null>(null);
  const [completedEx, setCompletedEx] = useState<Record<number, boolean>>({});
  const [activeTimerIdx, setActiveTimerIdx] = useState<number | null>(null);
  const [timerSeconds, setTimerSeconds] = useState<number>(30);

  useEffect(() => {
    if (activeTimerIdx === null) return;
    const id = setInterval(() => {
      setTimerSeconds((s) => {
        if (s <= 1) {
          setCompletedEx((prev) => ({ ...prev, [activeTimerIdx]: true }));
          setActiveTimerIdx(null);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeTimerIdx]);

  const handleAnalyzeFood = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: foodFile?.data,
          mimeType: foodFile?.mime,
          mealDescription: mealDesc,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Food analysis failed');
      setFoodResult(data);
      addFoodLog({
        id: `food_${Date.now()}`,
        profileId: activeProfile.id,
        createdAt: new Date().toISOString(),
        mealTitle: data.mealTitle,
        totalCalories: data.totalCalories,
        proteinG: data.proteinG,
        carbsG: data.carbsG,
        fatG: data.fatG,
        fiberG: data.fiberG,
        sugarG: data.sugarG,
        healthierAlternatives: data.healthierAlternatives,
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to recognize meal');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateNutrition = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType: 'nutrition',
          payload: { dietGoal },
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nutrition plan failed');
      setNutritionPlan(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to generate meal plan');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateWorkout = async (feedback?: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachType: 'workout',
          payload: { injuryFilter, completedCount: Object.values(completedEx).filter(Boolean).length, feedback },
          language,
          profileSummary: profileSummaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Workout plan failed');
      setWorkoutPlan(data);
      setCompletedEx({});
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to generate workout plan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'food', label: 'AI Food Recognition', icon: Apple },
          { id: 'nutrition', label: 'AI Nutrition Coach', icon: Utensils },
          { id: 'workout', label: 'AI Workout Coach', icon: Dumbbell },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSubTab(item.id as typeof subTab);
                setErrorMsg(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === item.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* FEATURE 5: AI FOOD RECOGNITION */}
      {subTab === 'food' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Food Recognition</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Snap a photo of your plate or describe a meal to estimate calories, macros (protein, carbs, fat, fiber, sugar), and healthier swaps.
            </p>
            <FileUploadBox
              accept="image/*"
              label="Take or Upload Meal Photo"
              sublabel="Supports home-cooked meals, bowls, plates, and snacks"
              previewUrl={foodFile?.data}
              fileName={foodFile?.name}
              onFileSelected={(data, mime, name) => setFoodFile({ data, mime, name })}
            />
            <input
              type="text"
              value={mealDesc}
              onChange={(e) => setMealDesc(e.target.value)}
              placeholder="Or describe meal (e.g., 2 masala dosas with coconut chutney and sambar)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleAnalyzeFood}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? 'Estimating Nutrition...' : 'Analyze Meal & Log Calories'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-5">
            {!foodResult ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
                <Apple className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Analyze a meal photo or description
                </p>
                {foodLogs.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    {foodLogs.length} meal(s) logged in history.
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{foodResult.mealTitle}</h3>
                    <p className="text-xs text-slate-500">Logged to daily nutrition tracker</p>
                  </div>
                  <p className="font-mono-num text-xl font-bold text-teal-700 dark:text-teal-400">
                    {foodResult.totalCalories} kcal
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-3 text-center">
                  {[
                    { label: 'Protein', val: `${foodResult.proteinG}g` },
                    { label: 'Carbs', val: `${foodResult.carbsG}g` },
                    { label: 'Fat', val: `${foodResult.fatG}g` },
                    { label: 'Fiber', val: `${foodResult.fiberG}g` },
                    { label: 'Sugar', val: `${foodResult.sugarG}g` },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500">{m.label}</p>
                      <p className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white">{m.val}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Detected Items</h4>
                  <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {foodResult.detectedItems.map((d, i) => (
                      <li key={i} className="flex justify-between py-2">
                        <span className="text-slate-700 dark:text-slate-300">{d.name} ({d.portion})</span>
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-white">{d.calories} kcal</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Healthier Alternatives</h4>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {foodResult.healthierAlternatives.map((alt, i) => (
                      <li key={i}>• {alt}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* FEATURE 6: AI NUTRITION COACH */}
      {subTab === 'nutrition' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex-1 min-w-[240px]">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Nutrition Coach</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily personalized meal plan, grocery checklist, healthy recipes, meal reminders, and water target.
                </p>
                <input
                  type="text"
                  value={dietGoal}
                  onChange={(e) => setDietGoal(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="Dietary preference or goal (e.g., Vegetarian, Diabetes-friendly, High-protein)"
                />
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateNutrition}
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {loading ? 'Building Meal Plan...' : 'Generate Personalized Meal Plan'}
              </button>
            </div>
          </section>

          {nutritionPlan && (
            <div className="grid gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Daily Meal Schedule</h3>
                  <span className="font-mono-num text-xs font-semibold text-teal-700 dark:text-teal-400">
                    {nutritionPlan.dailyCalorieTarget} kcal · {nutritionPlan.waterTargetLiters}L Water
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {nutritionPlan.meals.map((meal, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-4 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {meal.slot} · <span className="font-mono-num text-slate-500">{meal.time}</span>
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">{meal.title}</p>
                        {meal.notes && <p className="mt-0.5 text-slate-500">{meal.notes}</p>}
                      </div>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {meal.calories} kcal
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Healthy Recipe Suggestions</h4>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    {nutritionPlan.recipes.map((r, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                        <p className="font-semibold text-slate-900 dark:text-white">{r.name}</p>
                        <p className="text-slate-500">Prep: {r.prepTime}</p>
                        <p className="mt-2 font-medium text-slate-700 dark:text-slate-300">
                          Ingredients: {r.ingredients.join(', ')}
                        </p>
                        <ol className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                          {r.steps.map((st, k) => <li key={k}>{k + 1}. {st}</li>)}
                        </ol>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Grocery Shopping List</h3>
                <div className="mt-4 space-y-2">
                  {nutritionPlan.groceryList.map((item) => {
                    const checked = !!checkedGrocery[item];
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCheckedGrocery((p) => ({ ...p, [item]: !p[item] }))}
                        className="flex w-full items-center gap-2.5 text-left text-xs py-1.5"
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className={checked ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                          {item}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* FEATURE 7: AI WORKOUT COACH */}
      {subTab === 'workout' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex-1 min-w-[240px]">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Workout Coach</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Injury-aware exercise plans with animated movement guides and automatic AI intensity adjustments.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {['None (Full Mobility)', 'Knee Friendly', 'Lower Back Safe', 'Shoulder Safe', 'Senior Balance & Chair'].map((inj) => (
                    <button
                      key={inj}
                      type="button"
                      onClick={() => setInjuryFilter(inj)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        injuryFilter === inj
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {inj}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleGenerateWorkout()}
                  className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {loading ? 'Creating Plan...' : 'Generate Workout Plan'}
                </button>
                {workoutPlan && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleGenerateWorkout('Make it gentler and focus on recovery')}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Auto-Adjust Lighter
                  </button>
                )}
              </div>
            </div>
          </section>

          {workoutPlan && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{workoutPlan.planTitle}</h3>
                  <p className="text-xs text-slate-500">{workoutPlan.adjustmentNote}</p>
                </div>
                <span className="font-mono-num text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {Object.values(completedEx).filter(Boolean).length}/{workoutPlan.exercises.length} Completed · {workoutPlan.durationMinutes} min
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {workoutPlan.exercises.map((ex, idx) => {
                  const isRunning = activeTimerIdx === idx;
                  const isDone = !!completedEx[idx];
                  return (
                    <div
                      key={idx}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <AnimatedExerciseFigure animationKey={ex.animationKey} active={isRunning} />
                        <div className="mt-4 flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{ex.name}</h4>
                            <p className="font-mono-num text-xs text-teal-700 dark:text-teal-400">{ex.setsReps}</p>
                          </div>
                          {isDone && (
                            <span className="rounded-md bg-emerald-600/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Done
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{ex.instructions}</p>
                        {ex.injurySafeNote && (
                          <p className="mt-1.5 text-[11px] text-slate-500">Safety: {ex.injurySafeNote}</p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            if (isRunning) {
                              setActiveTimerIdx(null);
                            } else {
                              setTimerSeconds(ex.durationSec || 30);
                              setActiveTimerIdx(idx);
                            }
                          }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                        >
                          {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          <span className="font-mono-num">{isRunning ? `${timerSeconds}s` : `Start ${ex.durationSec || 30}s`}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompletedEx((p) => ({ ...p, [idx]: !p[idx] }))}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                            isDone
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isDone ? 'Completed' : 'Mark Done'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
