import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

// Parseur résilient : évite les crashs "Unexpected string" ou troncature sur les gros lots
function safeParseRecipesJson(raw: string): any[] {
  let cleaned = (raw || "").trim();

  // Retire d'éventuels blocs ```json ... ```
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  // Isoler l'objet JSON principal si du texte entoure les accolades
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  // Tentative 1 : parse direct (avec nettoyage des virgules traînantes)
  try {
    const noTrailingCommas = cleaned.replace(/,\s*([}\]])/g, "$1");
    const parsed = JSON.parse(noTrailingCommas);
    if (Array.isArray(parsed?.recipes)) return parsed.recipes;
  } catch {
    // On passe au mode récupération par objet individuel
  }

  // Tentative 2 : extraction recette par recette si le tableau a été tronqué ou mal échappé
  const recipesStart = cleaned.indexOf('"recipes"');
  const arrayStart = recipesStart !== -1 ? cleaned.indexOf("[", recipesStart) : cleaned.indexOf("[");
  if (arrayStart === -1) return [];

  const recovered: any[] = [];
  let depth = 0;
  let inString = false;
  let escapeNext = false;
  let objStart = -1;

  for (let i = arrayStart + 1; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === "\\") {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && objStart !== -1) {
        const candidateStr = cleaned.slice(objStart, i + 1).replace(/,\s*([}\]])/g, "$1");
        try {
          const item = JSON.parse(candidateStr);
          if (item && typeof item.title === "string") {
            recovered.push(item);
          }
        } catch {
          // Ignore uniquement l'objet corrompu
        }
        objStart = -1;
      }
    }
  }

  return recovered;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY")!;

    if (!geminiApiKey) {
      throw new Error("Variable d'environnement GEMINI_API_KEY manquante.");
    }

    let taste = "Mix";
    let vibe = "Gourmande";
    let count = 12;
    let maxKcal: number | null = null;
    let kcalTolerance = 10;
    let customPrompt = "";

    try {
      const body = await req.json();
      if (body?.taste) taste = String(body.taste);
      if (body?.vibe) vibe = String(body.vibe);
      if (body?.count) {
        const parsedCount = Number(body.count);
        if (Number.isFinite(parsedCount)) {
          count = Math.min(20, Math.max(5, Math.round(parsedCount)));
        }
      }
      if (body?.max_kcal !== null && body?.max_kcal !== undefined && body?.max_kcal !== "") {
        const parsedKcal = Number(body.max_kcal);
        if (Number.isFinite(parsedKcal) && parsedKcal > 0) {
          maxKcal = Math.round(parsedKcal);
        }
      }
      if (body?.kcal_tolerance !== null && body?.kcal_tolerance !== undefined) {
        const parsedTol = Number(body.kcal_tolerance);
        if (Number.isFinite(parsedTol) && parsedTol >= 0) {
          kcalTolerance = Math.min(50, Math.round(parsedTol));
        }
      }
      if (body?.custom_prompt) {
        customPrompt = String(body.custom_prompt).trim();
      }
    } catch {
      // Valeurs par défaut
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const [inventoryRes, recipesRes] = await Promise.all([
      supabase.from("inventory").select("name, current_quantity, unit"),
      supabase.from("recipes").select("title, status").order("created_at", { ascending: false }).limit(150),
    ]);

    const stockList = (inventoryRes.data || [])
      .filter((i) => Number(i.current_quantity ?? 0) > 0)
      .map((i) => `${i.name} (${i.current_quantity} ${i.unit || "unité(s)"})`)
      .join(", ");

    const allRecipes = recipesRes.data || [];
    const likedTitles = allRecipes.filter((r) => r.status === "liked").map((r) => r.title);
    const dislikedTitles = allRecipes.filter((r) => r.status === "disliked").map((r) => r.title);
    const allExistingTitles = allRecipes.map((r) => r.title);

    const isCutMode = vibe.toLowerCase().includes("sèche");

    let kcalConstraintBlock = "";
    if (maxKcal) {
      const minBound = Math.round(maxKcal * (1 - kcalTolerance / 100));
      const maxBound = Math.round(maxKcal * (1 + kcalTolerance / 100));
      kcalConstraintBlock = `- CONTRAINTE CALORIQUE STRICTE : Chaque recette DOIT viser environ ${maxKcal} kcal par portion, avec une tolérance autorisée de ±${kcalTolerance}% (soit impérativement entre ${minBound} kcal et ${maxBound} kcal par portion). Ajuste les quantités d'ingrédients pour respecter cette fourchette.`;
    }

    const customNoteBlock = customPrompt
      ? `- CONSIGNE SPÉCIALE UTILISATEUR (PRIORITAIRE) : "${customPrompt}"`
      : "";

    const systemInstruction = `Tu es le chef créatif de Matthew (MSCourses) pour un foyer de 2 personnes.

APPAREILS DISPONIBLES EN CUISINE :
- Airfryer 6L Moulinex
- BlendUp Moulinex (blender)
- Dolci Moulinex (machine à glaces / sorbets / desserts glacés)
- Four traditionnel
- Micro-ondes
- Plaque de cuisson
- Mixeur plongeur
Exploite intelligemment ces appareils selon les recettes et indique toujours les températures, durées et préchauffages précis.

PHILOSOPHIE & CONTRAINTES :
- ${isCutMode ? "Objectif demandé : Recettes adaptées à la SÈCHE (riches en protéines, calories maîtrisées)." : "Objectif général : Recettes PLAISIR & WEEK-END variées et créatives (pas limitées à un régime de sèche)."}
${kcalConstraintBlock}
${customNoteBlock}
- DÉCOUVERTE AVANT TOUT : Ne te limite SURTOUT PAS au stock actuel. Propose des plats variés, des cuisines du monde et de vraies découvertes.
- EXCLUSION STRICTE : JAMAIS de beurre de cacahuète (peanut butter).
- MÉMOIRE : Inspire-toi du style des recettes LIKÉES, bannis le style des recettes DISLIKÉES, et ne répète JAMAIS un titre déjà proposé.
- FORMATAGE JSON STRICT : N'utilise JAMAIS de guillemets doubles (") à l'intérieur des textes (utilise des apostrophes ' ou des guillemets français « ») afin de garantir un JSON 100% valide.
- INGRÉDIENTS PRÉCIS : Utilise des noms simples pour la corrélation stock ("Filet de poulet", "Oeuf", "Farine", "Lait demi-écrémé", "Riz Basmati") ET ajoute un champ "note" utile dès que nécessaire (ex: "surgelées, incorporer encore gelées", "à décongeler au frigo", "frais", "coupé en dés").
- ÉTAPES STRUCTURÉES & DÉTAILLÉES : Découpe la préparation en 4 à 6 étapes chronologiques bien détaillées (1. Mise en place / découpe précise, 2. Préchauffage / préparation des appareils ou sauces, 3. Cuisson principale avec températures exactes et repères visuels, 4. Finition / dressage / astuce de chef). Chaque étape doit contenir 2 à 3 phrases concrètes et pédagogiques (jamais expédié en 2 étapes).

Réponds UNIQUEMENT en JSON valide respectant strictement le schéma demandé.`;

    const userPrompt = `DEMANDE ACTUELLE :
- Type : ${taste} (si "Salé" : 100% salé ; si "Sucré" : 100% sucré/desserts/glaces Dolci/goûters ; si "Mix" : mélange équilibré salé + sucré)
- Envie / Ambiance : ${vibe}
- Nombre exact de recettes à générer : ${count}
${maxKcal ? `- Cible calorique : ${maxKcal} kcal (±${kcalTolerance}%) par portion` : ""}
${customPrompt ? `- Commentaire / Envie précise : ${customPrompt}` : ""}

STOCK ACTUEL (indicatif uniquement, ne te restreins pas à cette liste) :
${stockList || "Non renseigné"}

RECETTES LIKÉES :
${likedTitles.length ? likedTitles.join(" | ") : "Aucune encore"}

RECETTES DISLIKÉES (à éviter) :
${dislikedTitles.length ? dislikedTitles.join(" | ") : "Aucune encore"}

TITRES DÉJÀ PROPOSÉS (interdiction de répéter) :
${allExistingTitles.length ? allExistingTitles.join(" | ") : "Aucun"}

Génère exactement ${count} nouvelles recettes originales au format JSON :
{
  "recipes": [
    {
      "title": "Nom court et appétissant",
      "category": "${taste === "Sucré" ? "Sucré" : "Salé"} • ${vibe}",
      "prep_time": "ex: 25 min",
      "macros": "ex: ~620 kcal • 45g P • 58g G • 18g L (OBLIGATOIRE : toujours indiquer kcal, P, G et L)",
      "summary": "Résumé appétissant en 1 à 2 phrases pour la carte Tinder.",
      "ingredients": [
        { "name": "Myrtilles", "quantity": 100, "unit": "g", "note": "surgelées, incorporer encore gelées" }
      ],
      "steps_detail": [
        {
          "title": "Préparation & Découpe",
          "duration": "5 min",
          "appliance": "Plan de travail",
          "detail": "Décris précisément la taille de découpe, l'assaisonnement et la préparation avant cuisson en 2 à 3 phrases claires."
        }
      ]
      ]
    }
  ]
}`;

    const CANDIDATE_MODELS = [
      {
        name: "gemini-3.6-flash",
        timeoutMs: 65000,
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 16384,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: "none" },
        },
      },
      {
        name: "gemini-3.8-flash",
        timeoutMs: 65000,
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 16384,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: "none" },
        },
      },
    ];

    let geminiData: GeminiGenerateResponse | null = null;
    let firstDetailedError = "";

    for (const cfg of CANDIDATE_MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${cfg.name}:generateContent?key=${geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: cfg.generationConfig,
            }),
          }
        );

        if (res.ok) {
          geminiData = (await res.json()) as GeminiGenerateResponse;
          break;
        }

        const errText = await res.text();
        const formattedErr = `[${cfg.name} -> ${res.status}] ${errText}`;
        console.error(formattedErr);
        if (!firstDetailedError) firstDetailedError = formattedErr;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const formattedErr = `[${cfg.name} -> exception] ${msg}`;
        console.error(formattedErr);
        if (!firstDetailedError) firstDetailedError = formattedErr;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!geminiData) {
      throw new Error(`Échec génération recettes : ${firstDetailedError}`);
    }

    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Réponse vide renvoyée par Gemini.");
    }

    const generated = safeParseRecipesJson(rawText);

    if (generated.length === 0) {
      throw new Error("Aucune recette valide n'a pu être extraite de la réponse Gemini.");
    }

    const rowsToInsert = generated.map((r: any) => {
      const stepsDetail = Array.isArray(r.steps_detail) ? r.steps_detail : [];
      const fallbackStepsText = stepsDetail
        .map((s: any, idx: number) => `${idx + 1}. ${s.title ? `${s.title} : ` : ""}${s.detail || ""}`)
        .join("\n");

      return {
        title: String(r.title || "Recette sans titre").trim(),
        category: String(r.category || `${taste} • ${vibe}`).trim(),
        prep_time: String(r.prep_time || "15 min").trim(),
        macros: String(r.macros || "").trim(),
        summary: String(r.summary || "").trim(),
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        steps_detail: stepsDetail,
        steps: String(r.steps || fallbackStepsText || r.summary || "").trim(),
        status: "pending",
      };
    });

    const { data: inserted, error: insertErr } = await supabase
      .from("recipes")
      .insert(rowsToInsert)
      .select();

    if (insertErr) throw insertErr;

    return new Response(JSON.stringify({ recipes: inserted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Erreur generate-recipes:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});